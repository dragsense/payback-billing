import { Injectable, Logger } from "@nestjs/common";
import type {
  IBusinessFeatures,
  TUpdateBusinessFeaturesData,
} from "@payback-billing/contracts";
import { EntityService, type IBoundEntityService } from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessFeatureEntity } from "./entities";

/** Per-business, not per-tenant: a platform owner edits them from outside. */
const NO_SCOPE = { access: [] as [], skipTenantScope: true };

const QUERY: EntityQueryConfig = {
  alias: "businessFeature",
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: { businessId: { type: "eq", column: "businessId" } },
};

/**
 * A business's feature overrides.
 *
 * `get` never 404s: a business with no row simply has no overrides, which is
 * the common case, so callers get empty lists rather than having to handle a
 * missing profile.
 */
@Injectable()
export class BusinessFeaturesService {
  private readonly logger = new Logger(BusinessFeaturesService.name);
  private readonly entity: IBoundEntityService<BusinessFeatureEntity>;

  constructor(entityService: EntityService) {
    this.entity = entityService.bind(BusinessFeatureEntity, QUERY);
  }

  async get(businessId: string): Promise<IBusinessFeatures> {
    const row = await this.entity
      .getRepository()
      .findOne({ where: { businessId } });

    return {
      businessId,
      includeFeatures: row?.includeFeatures ?? [],
      excludeFeatures: row?.excludeFeatures ?? [],
    };
  }

  /** Upsert — the row is created the first time an override is set. */
  async update(
    businessId: string,
    input: TUpdateBusinessFeaturesData,
  ): Promise<IBusinessFeatures> {
    const repo = this.entity.getRepository();
    const existing = await repo.findOne({ where: { businessId } });

    if (existing) {
      await this.entity.update(
        existing.id,
        {
          ...(input.includeFeatures !== undefined
            ? { includeFeatures: input.includeFeatures }
            : null),
          ...(input.excludeFeatures !== undefined
            ? { excludeFeatures: input.excludeFeatures }
            : null),
        } as never,
        undefined,
        NO_SCOPE,
      );
    } else {
      await this.entity.create({
        businessId,
        includeFeatures: input.includeFeatures ?? [],
        excludeFeatures: input.excludeFeatures ?? [],
      } as never);
    }

    this.logger.log(`Business features updated: ${businessId}`);
    return this.get(businessId);
  }
}
