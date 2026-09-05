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
import type { EntityQueryConfig } from "../../../common/query";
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
  private readonly opts: LookupCatalogOptions;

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
      methods: ["POST", "DELETE"],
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

  list(query: TLookupListQuery): Promise<IPaginatedResponse<TEntity>> {
    return this.entity.list(query, GLOBAL_CATALOG);
  }

  async create(value: string): Promise<TCreateLookupValueResponse> {
    const normalized = value.trim();
    const taken = await this.entity.getRepository().findOne({
      where: { value: normalized } as never,
    });

    if (taken && !taken.deletedAt) {
      throw new ConflictException(`Value "${normalized}" already exists`);
    }

    if (taken?.deletedAt) {
      taken.deletedAt = null;
      taken.deletedByUserId = null;
      taken.isSystem = false;
      taken.tenantId = null;
      const saved = await this.entity.getRepository().save(taken);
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
    } as never);

    return {
      message: "Created successfully",
      id: row.id,
      value: row.value,
    };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.entity.get(id, GLOBAL_CATALOG);
    if (!row) throw new NotFoundException("Not found");
    await this.entity.softDelete(id, undefined, GLOBAL_CATALOG);
    return { message: "Deleted successfully" };
  }
}
