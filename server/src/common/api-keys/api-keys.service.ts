import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EResource,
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

export const API_KEY_QUERY: EntityQueryConfig = {
  alias: "apiKey",
  restrictedFields: ["keyHash", "passwordHash"],
  searchable: ["name", "keyPrefix"],
  sortable: ["createdAt", "updatedAt", "name", "lastUsedAt", "expiresAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
};

@Injectable()
export class ApiKeysService implements OnModuleInit {
  private readonly authConfig: AuthConfig;
  private readonly entity: IBoundEntityService<ApiKeyEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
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

  /**
   * The account a key belongs to — and therefore signs in as.
   *
   * No target, or the caller themself: the caller. Otherwise the key is for a
   * business, and a business's data lives under its tenant, which only its
   * ADMIN account is inside. So:
   * - a business ADMIN → that account;
   * - a business owner (SUPER_ADMIN) → the ADMIN of the business they own.
   *   The owner has no tenant, so a key on the owner would reach none of the
   *   business's records;
   * - anyone else (staff, clients) → refused.
   */
  private async keyHolder(callerId: string, targetId?: string): Promise<string> {
    if (!targetId || targetId === callerId) return callerId;

    const users = this.entityService.getRepository(UserEntity);
    const target = await users.findOne({
      where: { id: targetId, deletedAt: IsNull() },
    });
    if (!target) throw new NotFoundException("User not found");
    if (target.level === EUserLevels.ADMIN) return target.id;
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
    return admin.id;
  }

  async create(
    callerId: string,
    input: TCreateApiKeyData,
  ): Promise<ICreateApiKeyResponse> {
    this.assertEnabled();
    const userId = await this.keyHolder(callerId, input.userId);
    const { raw, keyPrefix } = generateApiKey(this.authConfig.apiKeyPrefix);
    const expiresAt =
      input.expiresInDays != null
        ? new Date(Date.now() + input.expiresInDays * 86_400_000)
        : null;

    const scopes =
      input.scopes && input.scopes.length > 0 ? input.scopes : null;

    const created = await this.entity.create({
      userId,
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

  async list(
    callerId: string,
    query: TApiKeyListQuery,
  ): Promise<IPaginatedResponse<ApiKeyEntity>> {
    this.assertEnabled();
    const { userId: targetId, ...rest } = query;
    const userId = await this.keyHolder(callerId, targetId);
    return this.entity.list(rest, {
      access: { type: "eq", column: "userId", value: userId },
      beforeQuery: (qb) => {
        qb.andWhere("apiKey.revokedAt IS NULL");
      },
    });
  }

  /**
   * Any key, whoever holds it: the route is the platform owner's alone, and
   * the keys they manage belong to business admins, not to themselves.
   */
  async revoke(id: string): Promise<{ message: string }> {
    this.assertEnabled();
    const row = await this.entity.get(id, { access: [] });
    if (!row || row.revokedAt) throw new NotFoundException("API key not found");
    await this.entity.update(id, { revokedAt: new Date() }, undefined, {
      access: [],
    });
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

    await this.entity.update(entity.id, { lastUsedAt: new Date() });

    return {
      entity,
      userId: entity.userId,
      scopes: entity.scopes,
    };
  }
}
