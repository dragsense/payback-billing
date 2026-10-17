import { Injectable, Logger, NotFoundException, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  clientSubscriptionPlanListQuerySchema,
  filtersFromListSchema,
  type IClientSubscriptionPlan,
  type IPaginatedResponse,
  type TClientSubscriptionPlanListQuery,
  type TCreateClientSubscriptionPlanData,
  type TCreateClientSubscriptionPlanResponse,
  type TUpdateClientSubscriptionPlanData,
  type IMessageResponse,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { ClientSubscriptionPlanEntity } from "./entities";

export const CLIENT_SUBSCRIPTION_PLAN_QUERY: EntityQueryConfig = {
  alias: "clientSubscriptionPlan",
  searchable: ["title", "description"],
  sortable: ["createdAt", "updatedAt", "title", "price", "sortOrder"],
  defaultSort: { field: "sortOrder", order: "ASC" },
  filters: filtersFromListSchema(clientSubscriptionPlanListQuerySchema),
};

const DECIMAL_FIELDS = [
  "price",
  "calculatedPrice",
  "signupFee",
  "cancellationFee",
  "discountPercentage",
] as const;

type TDecimalField = (typeof DECIMAL_FIELDS)[number];

/** Keeps only the decimal fields present on the input, mapping cleared ones to `null`. */
function decimalPatch(
  input: Partial<Record<TDecimalField, number | null>>,
): Partial<Record<TDecimalField, number | null>> {
  const patch: Partial<Record<TDecimalField, number | null>> = {};
  for (const field of DECIMAL_FIELDS) {
    if (!(field in input)) continue;
    const value = input[field];
    patch[field] = value ?? null;
  }
  return patch;
}

@Injectable()
export class ClientSubscriptionPlansService implements OnModuleInit {
  private readonly logger = new Logger(ClientSubscriptionPlansService.name);
  private readonly entity: IBoundEntityService<ClientSubscriptionPlanEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      ClientSubscriptionPlanEntity,
      CLIENT_SUBSCRIPTION_PLAN_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CLIENT_SUBSCRIPTION_PLANS);
    ActivityLogRegistry.register({
      module: "client-subscription-plans",
      endpoints: ["/api/client-subscription-plans"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TClientSubscriptionPlanListQuery,
  ): Promise<IPaginatedResponse<IClientSubscriptionPlan>> {
    return this.entity.list(query, { access: [] });
  }

  /** The list page's figures, over the plans its filters match. */
  stats(query: TClientSubscriptionPlanListQuery) {
    return this.entity.stats(
      query,
      {
        enabled: countWhere(`"clientSubscriptionPlan"."enabled" = true`),
        disabled: countWhere(`"clientSubscriptionPlan"."enabled" = false`),
      },
      { access: [] },
    );
  }

  async get(id: string): Promise<IClientSubscriptionPlan> {
    const row = await this.entity.get(id, { access: [] });
    if (!row) throw new NotFoundException("Client subscription plan not found");
    return row;
  }

  async create(
    input: TCreateClientSubscriptionPlanData,
  ): Promise<TCreateClientSubscriptionPlanResponse> {
    const {
      price,
      calculatedPrice,
      signupFee,
      cancellationFee,
      discountPercentage,
      ...rest
    } = input;
    const row = await this.entity.create({
      ...rest,
      ...decimalPatch({
        price,
        calculatedPrice,
        signupFee,
        cancellationFee,
        discountPercentage,
      }),
    });
    this.logger.log(`Client subscription plan created: ${row.id}`);
    return {
      message: "Client subscription plan created successfully",
      id: row.id,
    };
  }

  async update(
    id: string,
    input: TUpdateClientSubscriptionPlanData,
  ): Promise<TCreateClientSubscriptionPlanResponse> {
    await this.get(id);
    const {
      price,
      calculatedPrice,
      signupFee,
      cancellationFee,
      discountPercentage,
      ...rest
    } = input;
    // Same reach as `get` above: tenant-scoped, not limited to the creator.
    const row = await this.entity.update(
      id,
      {
        ...rest,
        ...decimalPatch({
          price,
          calculatedPrice,
          signupFee,
          cancellationFee,
          discountPercentage,
        }),
      },
      undefined,
      { access: [] },
    );
    this.logger.log(`Client subscription plan updated: ${row.id}`);
    return {
      message: "Client subscription plan updated successfully",
      id: row.id,
    };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Client plan deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Client plan restored successfully" };
  }
}
