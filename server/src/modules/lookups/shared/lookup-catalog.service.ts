import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  type Type,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type IListStats,
  type ILookupValue,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateLookupValueResponse,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import type { ObjectLiteral } from "typeorm";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { AppConfig } from "../../../config";
import {
  countWhere,
  type EntityKey,
  type EntityQueryConfig,
} from "../../../common/query";
import type { LookupValueEntity } from "../entities";
import { seedLookupValues } from "../shared/lookup-seed";

/** Global catalog — no tenant ACL, no EResource permissions. */
const GLOBAL_CATALOG = { access: [] as [], skipTenantScope: true };

export type LookupCatalogOptions = {
  entity: Type<LookupValueEntity>;
  moduleName: string;
  endpoint: string;
  alias: string;
  seedValues: readonly string[];
  label: string;
};

@Injectable()
export abstract class LookupCatalogService<
  TEntity extends LookupValueEntity & ObjectLiteral,
> implements OnModuleInit
{
  protected readonly logger: Logger;
  protected readonly entity: IBoundEntityService<TEntity>;
  protected readonly opts: LookupCatalogOptions;

  constructor(
    entityService: EntityService,
    private readonly config: ConfigService,
    opts: LookupCatalogOptions,
  ) {
    this.opts = opts;
    this.logger = new Logger(opts.label);
    const query: EntityQueryConfig = {
      alias: opts.alias,
      searchable: ["value"],
      sortable: ["createdAt", "updatedAt", "value"],
      defaultSort: { field: "value", order: "ASC" },
    };
    this.entity = entityService.bind(opts.entity as Type<TEntity>, query);
  }

  async onModuleInit() {
    ActivityLogRegistry.register({
      module: this.opts.moduleName,
      endpoints: [this.opts.endpoint],
      methods: ["POST", "PATCH", "DELETE"],
    });

    const app = this.config.getOrThrow<AppConfig>("app");
    if (!app.seedEnabled) {
      this.logger.log(
        `Seed disabled (SEED_ENABLED=false); skipping ${this.opts.label}`,
      );
      return;
    }

    await seedLookupValues(
      this.entity.getRepository(),
      this.opts.seedValues,
      this.logger,
      this.opts.label,
    );
  }

  list(query: TLookupListQuery): Promise<IPaginatedResponse<ILookupValue>> {
    return this.entity.list(query, GLOBAL_CATALOG);
  }

  /** The catalogue's figures, over the values the list's filters match. */
  stats(query: TLookupListQuery): Promise<IListStats> {
    const alias = this.opts.alias;
    return this.entity.stats(
      query,
      {
        system: countWhere(`"${alias}"."isSystem" = true`),
        custom: countWhere(`"${alias}"."isSystem" = false`),
      },
      GLOBAL_CATALOG,
    );
  }

  /**
   * `extra` carries catalog-specific columns (e.g. sale-type serial numbers);
   * plain catalogs pass nothing and behave as before.
   */
  async create(
    value: string,
    extra: Record<string, unknown> = {},
  ): Promise<TCreateLookupValueResponse> {
    const normalized = value.trim();
    const taken = await this.entity.get(
      { value: normalized } as EntityKey,
      { ...GLOBAL_CATALOG, includeDeleted: true },
    );

    if (taken && !taken.deletedAt) {
      throw new ConflictException(`Value "${normalized}" already exists`);
    }

    if (taken?.deletedAt) {
      const saved = await this.entity.update(
        taken.id,
        {
          deletedAt: null,
          deletedByUserId: null,
          isSystem: false,
          tenantId: null,
          ...extra,
        } as never,
        undefined,
        { ...GLOBAL_CATALOG, includeDeleted: true },
      );
      return {
        message: "Created successfully",
        id: saved.id,
        value: saved.value,
      };
    }

    const row = await this.entity.create({
      value: normalized,
      isSystem: false,
      tenantId: null,
      ...extra,
    } as never);

    return {
      message: "Created successfully",
      id: row.id,
      value: row.value,
    };
  }

  /**
   * Edit a row. `value` is optional — a PATCH may carry only the catalogue's
   * extra columns (a sale type's rule, say).
   *
   * Renaming to a value another live row already holds conflicts, the same as
   * creating that value would. A soft-deleted row holding the name is left
   * alone: the unique index ignores it, so nothing collides.
   */
  async update(
    id: string,
    value?: string,
    extra: Record<string, unknown> = {},
  ): Promise<TCreateLookupValueResponse> {
    const row = await this.entity.get(id, GLOBAL_CATALOG);
    if (!row) throw new NotFoundException("Not found");

    const patch: Record<string, unknown> = { ...extra };

    if (value !== undefined) {
      const normalized = value.trim();
      if (normalized !== row.value) {
        const taken = await this.entity.get({ value: normalized } as EntityKey, GLOBAL_CATALOG);
        if (taken && taken.id !== id) {
          throw new ConflictException(`Value "${normalized}" already exists`);
        }
        patch.value = normalized;
      }
    }

    const saved = await this.entity.update(id, patch as never, undefined, GLOBAL_CATALOG);
    return { message: "Updated successfully", id: saved.id, value: saved.value };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.entity.get(id, GLOBAL_CATALOG);
    if (!row) throw new NotFoundException("Not found");
    await this.entity.softDelete(id, undefined, GLOBAL_CATALOG);
    return { message: "Deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, GLOBAL_CATALOG);
    return { message: "Restored successfully" };
  }
}
