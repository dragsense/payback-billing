import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  PROVINCES_BY_COUNTRY,
  type IMessageResponse,
  type IPaginatedResponse,
  type IProvince,
  type TCreateLookupValueResponse,
  type TLookupListQuery,
} from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { AppConfig } from "../../../config";
import { countWhere, type EntityQueryConfig } from "../../../common/query";
import { ProvinceEntity } from "../entities";
import { CountriesService } from "./countries.service";

/** Global catalogue — no tenant ACL, same as the other lookups. */
const GLOBAL_CATALOG = { access: [] as [], skipTenantScope: true };

const PROVINCE_QUERY: EntityQueryConfig = {
  alias: "province",
  searchable: ["value"],
  sortable: ["createdAt", "updatedAt", "value"],
  defaultSort: { field: "value", order: "ASC" },
  filters: { countryId: { type: "eq", column: "countryId" } },
};

/**
 * Provinces, scoped to a country.
 *
 * This does not extend `LookupCatalogService` like the other catalogues: every
 * row needs a `countryId`, so both the seed and `create` have to resolve a
 * country first, and `list` has to support narrowing by one.
 *
 * The seeded spellings come from `PROVINCES_BY_COUNTRY`, copied verbatim from
 * Payback — the tax authority matches the string exactly.
 */
@Injectable()
export class ProvincesService implements OnModuleInit {
  private readonly logger = new Logger(ProvincesService.name);
  private readonly entity: IBoundEntityService<ProvinceEntity>;

  constructor(
    entityService: EntityService,
    private readonly config: ConfigService,
    private readonly countries: CountriesService,
  ) {
    this.entity = entityService.bind(ProvinceEntity, PROVINCE_QUERY);
  }

  async onModuleInit() {
    ActivityLogRegistry.register({
      module: "provinces",
      endpoints: ["/api/provinces"],
      methods: ["POST", "PATCH", "DELETE"],
    });

    const app = this.config.getOrThrow<AppConfig>("app");
    if (!app.seedEnabled) {
      this.logger.log(
        "Seed disabled (SEED_ENABLED=false); skipping ProvincesService",
      );
      return;
    }
    await this.seed();
  }

  /**
   * Insert the provinces each seeded country is missing. Idempotent, and it runs
   * after `CountriesService` has seeded — Nest resolves `CountriesService` first
   * because it is injected here, so its `onModuleInit` has already run.
   */
  private async seed(): Promise<void> {
    const repo = this.entity.getRepository();
    let added = 0;

    for (const [countryName, provinces] of Object.entries(
      PROVINCES_BY_COUNTRY,
    )) {
      const country = await this.countries.findByValue(countryName);
      if (!country) {
        this.logger.warn(
          `No "${countryName}" country row — skipping its provinces`,
        );
        continue;
      }

      const existing = await repo.find({
        select: ["value"],
        where: { countryId: country.id, deletedAt: IsNull() },
      });
      const have = new Set(existing.map((row) => row.value));
      const missing = provinces.filter((value) => !have.has(value));
      if (missing.length === 0) continue;

      await repo.insert(
        missing.map((value) => ({
          value,
          isSystem: true,
          countryId: country.id,
          tenantId: null,
        })),
      );
      added += missing.length;
    }

    this.logger.log(
      added > 0
        ? `ProvincesService: seeded ${added} new rows`
        : "ProvincesService: seed up to date",
    );
  }

  /** `countryId` on the query narrows to one country's provinces. */
  /** `country` comes along so a row can show which country it belongs to. */
  list(query: TLookupListQuery): Promise<IPaginatedResponse<IProvince>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["country"] },
      GLOBAL_CATALOG,
    ) as unknown as Promise<IPaginatedResponse<IProvince>>;
  }

  /** The catalogue's figures, over the provinces the list's filters match. */
  stats(query: TLookupListQuery) {
    return this.entity.stats(
      query,
      {
        system: countWhere(`"province"."isSystem" = true`),
        custom: countWhere(`"province"."isSystem" = false`),
      },
      GLOBAL_CATALOG,
    );
  }

  async create(
    value: string,
    countryId: string,
  ): Promise<TCreateLookupValueResponse> {
    const normalized = value.trim();

    // Unique per country, not globally — two countries may share a name.
    const taken = await this.entity.getRepository().findOne({
      where: { value: normalized, countryId },
      withDeleted: true,
    });

    if (taken && !taken.deletedAt) {
      return { message: "Created successfully", id: taken.id, value: taken.value };
    }
    if (taken?.deletedAt) {
      const saved = await this.entity.update(
        taken.id,
        { deletedAt: null, deletedByUserId: null, isSystem: false } as never,
        undefined,
        { ...GLOBAL_CATALOG, includeDeleted: true },
      );
      return { message: "Created successfully", id: saved.id, value: saved.value };
    }

    const row = await this.entity.create({
      value: normalized,
      countryId,
      isSystem: false,
      tenantId: null,
    } as never);
    return { message: "Created successfully", id: row.id, value: row.value };
  }

  /**
   * Edit a province. Either the name, the country it sits under, or both — so
   * the uniqueness check has to run against the country the row will end up in,
   * not the one it is in now.
   */
  async update(
    id: string,
    value?: string,
    countryId?: string,
  ): Promise<TCreateLookupValueResponse> {
    const row = await this.entity.get(id, GLOBAL_CATALOG);
    if (!row) throw new NotFoundException("Province not found");

    const patch: Record<string, unknown> = {};
    const nextCountryId = countryId ?? row.countryId;
    const nextValue = value === undefined ? row.value : value.trim();

    if (nextValue !== row.value || nextCountryId !== row.countryId) {
      const taken = await this.entity.getRepository().findOne({
        where: {
          value: nextValue,
          countryId: nextCountryId ?? IsNull(),
        },
      });
      if (taken && taken.id !== id) {
        throw new ConflictException(
          `"${nextValue}" already exists in that country`,
        );
      }
      if (nextValue !== row.value) patch.value = nextValue;
      if (nextCountryId !== row.countryId) patch.countryId = nextCountryId;
    }

    const saved = await this.entity.update(id, patch as never, undefined, GLOBAL_CATALOG);
    return { message: "Updated successfully", id: saved.id, value: saved.value };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, GLOBAL_CATALOG);
    return { message: "Deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, GLOBAL_CATALOG);
    return { message: "Restored successfully" };
  }
}
