import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ModuleRef } from "@nestjs/core";
import {
  EResource,
  ESubscriptionFeatures,
  EUserLevels,
  type IApiKeyAvailability,
  type ICreateApiKeyResponse,
  type IPaginatedResponse,
  type TApiKeyListQuery,
  type TCreateApiKeyData,
} from "@payback-billing/contracts";
import type { AuthConfig } from "../../config";
import { ActivityLogRegistry } from "../activity-logs";
import { PermissionsService } from "../roles";
import {
  EntityService,
  type IBoundEntityService,
} from "../database";
import type { EntityQueryConfig } from "../query";
import {
  generateApiKey,
  hashAuthSecret,
} from "../../modules/auth/utils/auth-crypto";
import { IsNull } from "typeorm";
// Entity files directly, not the `../base` barrel — it pulls in modules that
// depend on this one.
import { BusinessEntity } from "../base/business/entities/business.entity";
import { UserEntity } from "../base/users/entities/user.entity";
import { ApiKeyEntity } from "./entities/api-key.entity";
import type { ResolvedApiKey } from "./types";
// Resolved through `ModuleRef` at call time: that module already reaches this
// one through `common/auth`, so a constructor import would be circular.
import { BusinessSubscriptionsService } from "../../modules/business-subscriptions/business-subscriptions.service";

export const API_KEY_QUERY: EntityQueryConfig = {
  alias: "apiKey",
  restrictedFields: ["keyHash", "passwordHash"],
  searchable: ["name", "keyPrefix"],
  sortable: ["createdAt", "updatedAt", "name", "lastUsedAt", "expiresAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  // Keys live in the platform's tenant, where both who manage them sit (the
  // platform owner and every business owner), so the normal tenant scope
  // applies. A business owner reaches only the keys held by the admins of
  // businesses they own.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."userId" IN (SELECT u."id" FROM "users" u JOIN "businesses" b ON b."tenantId" = u."tenantId" WHERE b."userId" = :ownerUserId AND b."deletedAt" IS NULL)`,
              { ownerUserId: userId },
            ),
        }
      : [],
};

@Injectable()
export class ApiKeysService implements OnModuleInit {
  private readonly authConfig: AuthConfig;
  private readonly entity: IBoundEntityService<ApiKeyEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly moduleRef: ModuleRef,
    config: ConfigService,
  ) {
    this.authConfig = config.getOrThrow<AuthConfig>("auth");
    this.entity = this.entityService.bind(ApiKeyEntity, API_KEY_QUERY);
  }

  onModuleInit() {
    void this.permissions.ensureResource(EResource.API_KEYS);
    ActivityLogRegistry.register({
      module: "api-keys",
      endpoints: ["/api/api-keys"],
      methods: ["POST", "DELETE"],
    });
  }

  assertEnabled() {
    if (!this.authConfig.apiKeyEnabled) {
      throw new ServiceUnavailableException("API key auth is disabled");
    }
  }

  /** Whether the business's active plan includes the API keys feature. */
  async planAllowsApiKeys(businessId: string): Promise<boolean> {
    const features = await this.moduleRef
      .get(BusinessSubscriptionsService, { strict: false })
      .getSubscriptionFeatures(businessId);
    return features.includes(ESubscriptionFeatures.API_KEYS);
  }

  /**
   * Revoke every live key of the business when its plan no longer includes
   * API keys — called whenever its subscription or features change.
   */
  async syncWithPlan(businessId: string): Promise<void> {
    if (await this.planAllowsApiKeys(businessId)) return;
    const business = await this.entityService
      .getRepository(BusinessEntity)
      .findOne({ where: { id: businessId }, select: ["id", "tenantId"] });
    if (!business?.tenantId) return;
    // By holder, not by the key's tenant: keys live in the platform's tenant.
    // Raw repository — a plan change runs outside any one request's tenant.
    await this.entity
      .getRepository()
      .createQueryBuilder()
      .update()
      .set({ revokedAt: new Date() })
      .where("revokedAt IS NULL")
      .andWhere(
        `"userId" IN (SELECT "id" FROM "users" WHERE "tenantId" = :tenantId)`,
        { tenantId: business.tenantId },
      )
      .execute();
  }

  /**
   * The account a key belongs to — and therefore signs in as. Always a
   * business's ADMIN: a business's data lives under its tenant, which only its
   * admin account is inside.
   *
   * - a business ADMIN → that account;
   * - a business owner (SUPER_ADMIN) → the ADMIN of the business they own;
   * - anyone else, the platform owner included → refused.
   */
  private async keyHolder(targetId: string | undefined): Promise<UserEntity> {
    if (!targetId) {
      throw new BadRequestException(
        "API keys are issued to a business's admin account",
      );
    }
    const users = this.entityService.getRepository(UserEntity);
    const target = await users.findOne({
      where: { id: targetId, deletedAt: IsNull() },
    });
    if (!target) throw new NotFoundException("User not found");
    if (target.level === EUserLevels.ADMIN && target.tenantId) return target;
    if (target.level !== EUserLevels.SUPER_ADMIN) {
      throw new BadRequestException(
        "API keys are issued to a business's admin account",
      );
    }

    const business = await this.entityService
      .getRepository(BusinessEntity)
      .findOne({
        where: { userId: target.id, deletedAt: IsNull() },
        order: { createdAt: "ASC" },
      });
    const admin = business?.tenantId
      ? await users.findOne({
          where: {
            tenantId: business.tenantId,
            level: EUserLevels.ADMIN,
            deletedAt: IsNull(),
          },
          order: { createdAt: "ASC" },
        })
      : null;
    if (!admin) {
      throw new BadRequestException(
        "This owner's business has no admin account to issue a key to",
      );
    }
    return admin;
  }

  /**
   * Whose keys the caller may touch. A business owner only ever reaches their
   * own business — whatever `userId` they send — and the platform owner the
   * one they name.
   */
  private targetFor(
    actor: Pick<UserEntity, "id" | "level">,
    requested: string | undefined,
  ): string | undefined {
    return actor.level === EUserLevels.SUPER_ADMIN ? actor.id : requested;
  }

  /** Whether new keys may be issued for the business behind `userId`. */
  async availability(
    userId: string | undefined,
    actor: UserEntity,
  ): Promise<IApiKeyAvailability> {
    this.assertEnabled();
    const admin = await this.keyHolder(this.targetFor(actor, userId));
    const business = await this.entityService
      .getRepository(BusinessEntity)
      .findOne({ where: { tenantId: admin.tenantId!, deletedAt: IsNull() } });
    return {
      allowed: Boolean(business) && (await this.planAllowsApiKeys(business!.id)),
    };
  }

  async create(
    input: TCreateApiKeyData,
    actor: UserEntity,
  ): Promise<ICreateApiKeyResponse> {
    this.assertEnabled();
    const admin = await this.keyHolder(this.targetFor(actor, input.userId));
    const business = await this.entityService
      .getRepository(BusinessEntity)
      .findOne({ where: { tenantId: admin.tenantId!, deletedAt: IsNull() } });
    if (!business || !(await this.planAllowsApiKeys(business.id))) {
      throw new BadRequestException(
        "This business's subscription does not include API keys",
      );
    }
    const { raw, keyPrefix } = generateApiKey(this.authConfig.apiKeyPrefix);
    const expiresAt =
      input.expiresInDays != null
        ? new Date(Date.now() + input.expiresInDays * 86_400_000)
        : null;

    const scopes =
      input.scopes && input.scopes.length > 0 ? input.scopes : null;

    const created = await this.entity.create({
      // The holder — the business's admin — binds the key to its business;
      // the row itself stays in the platform's tenant (the request's).
      userId: admin.id,
      name: input.name.trim(),
      keyPrefix,
      keyHash: hashAuthSecret(raw),
      scopes,
      expiresAt,
      lastUsedAt: null,
      revokedAt: null,
    });

    const apiKey = await this.entity.get(created.id);

    return {
      apiKey: apiKey as unknown as ICreateApiKeyResponse["apiKey"],
      key: raw,
      message:
        "API key created. Store the secret now — it will not be shown again.",
    };
  }

  /**
   * One admin's keys when `userId` is given, else every business's — the
   * latter for the platform owner only; a business owner always gets their own.
   */
  async list(
    query: TApiKeyListQuery,
    actor: UserEntity,
  ): Promise<IPaginatedResponse<ApiKeyEntity>> {
    this.assertEnabled();
    const { userId, ...rest } = query;
    const targetId = this.targetFor(actor, userId);
    const admin = targetId ? await this.keyHolder(targetId) : null;
    // Reach comes from the config's `access`; this only picks one admin.
    return this.entity.list(rest, {
      beforeQuery: (qb) => {
        qb.andWhere("apiKey.revokedAt IS NULL");
        if (admin) qb.andWhere("apiKey.userId = :holderId", { holderId: admin.id });
      },
    });
  }

  /** Any key the caller reaches — the config's `access` decides which. */
  async revoke(id: string): Promise<{ message: string }> {
    this.assertEnabled();
    const row = await this.entity.get(id);
    if (!row || row.revokedAt) throw new NotFoundException("API key not found");
    await this.entity.update(id, { revokedAt: new Date() });
    return { message: "API key revoked" };
  }

  /** Resolve a raw secret to an active key (used by AuthGuard). */
  async resolveRawKey(raw: string): Promise<ResolvedApiKey | null> {
    if (!this.authConfig.apiKeyEnabled) return null;
    const keyHash = hashAuthSecret(raw);
    const entity = await this.entity
      .getRepository()
      .createQueryBuilder("apiKey")
      .addSelect("apiKey.keyHash")
      .leftJoinAndSelect("apiKey.user", "user")
      .where("apiKey.keyHash = :keyHash", { keyHash })
      .getOne();
    if (!entity || !entity.isValid()) return null;

    // Only a business admin's key; its business is the admin's tenant.
    const user = entity.user;
    if (!user || user.level !== EUserLevels.ADMIN || !user.tenantId) {
      return null;
    }
    const business = await this.entityService
      .getRepository(BusinessEntity)
      .findOne({ where: { tenantId: user.tenantId, deletedAt: IsNull() } });
    if (!business) return null;
    // Checked on every use, not only at issue: the plan may have changed.
    if (!(await this.planAllowsApiKeys(business.id))) {
      throw new ForbiddenException({
        statusCode: 403,
        code: "FEATURE_NOT_IN_PLAN",
        features: [ESubscriptionFeatures.API_KEYS],
        message: "Your subscription does not include API keys.",
      });
    }

    await this.entity.update(entity.id, { lastUsedAt: new Date() }, undefined, {
      skipTenantScope: true,
      access: [],
    });

    return {
      entity,
      userId: entity.userId,
      scopes: entity.scopes,
      businessId: business.id,
      tenantId: user.tenantId,
    };
  }
}
