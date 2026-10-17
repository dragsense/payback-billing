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
};

/**
 * The platform owner manages every business's keys from the platform's tenant,
 * while each key sits in its admin's — so these management reads cross it.
 */
const CROSS_TENANT = { access: [] as [], skipTenantScope: true };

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
    await this.entity
      .getRepository()
      .update(
        { tenantId: business.tenantId, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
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

  async create(input: TCreateApiKeyData): Promise<ICreateApiKeyResponse> {
    this.assertEnabled();
    const admin = await this.keyHolder(input.userId);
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
      userId: admin.id,
      // The admin's business, not the platform owner who issues it — the key
      // is bound to that tenant and checked against it on every use.
      tenantId: admin.tenantId,
      name: input.name.trim(),
      keyPrefix,
      keyHash: hashAuthSecret(raw),
      scopes,
      expiresAt,
      lastUsedAt: null,
      revokedAt: null,
    });

    const apiKey = await this.entity.get(created.id, CROSS_TENANT);

    return {
      apiKey: apiKey as unknown as ICreateApiKeyResponse["apiKey"],
      key: raw,
      message:
        "API key created. Store the secret now — it will not be shown again.",
    };
  }

  /** One admin's keys when `userId` is given, else every business's. */
  async list(query: TApiKeyListQuery): Promise<IPaginatedResponse<ApiKeyEntity>> {
    this.assertEnabled();
    const { userId: targetId, ...rest } = query;
    const admin = targetId ? await this.keyHolder(targetId) : null;
    return this.entity.list(rest, {
      ...CROSS_TENANT,
      ...(admin
        ? { access: { type: "eq", column: "userId", value: admin.id } }
        : null),
      beforeQuery: (qb) => {
        qb.andWhere("apiKey.revokedAt IS NULL");
      },
    });
  }

  /** Any key, whoever holds it: the route is the platform owner's alone. */
  async revoke(id: string): Promise<{ message: string }> {
    this.assertEnabled();
    const row = await this.entity.get(id, CROSS_TENANT);
    if (!row || row.revokedAt) throw new NotFoundException("API key not found");
    await this.entity.update(id, { revokedAt: new Date() }, undefined, CROSS_TENANT);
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

    // Only a business admin's key, still inside the tenant it was issued for.
    const user = entity.user;
    if (
      !user ||
      user.level !== EUserLevels.ADMIN ||
      !user.tenantId ||
      entity.tenantId !== user.tenantId
    ) {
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
