import { Injectable } from "@nestjs/common";
import {
  ESubscriptionStatus,
  EUserLevels,
  type IPaginatedResponse,
  type TBusinessSubscriptionHistoryListQuery,
} from "@payback-billing/contracts";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { BusinessSubscriptionHistoryEntity } from "../entities";

export const BUSINESS_SUBSCRIPTION_HISTORY_QUERY: EntityQueryConfig = {
  alias: "businessSubscriptionHistory",
  searchable: ["source", "message"],
  sortable: ["createdAt", "occurredAt", "startDate"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    businessSubscriptionId: { type: "eq", column: "businessSubscriptionId" },
    /**
     * The whole timeline for a business, across every subscription it has
     * held — joined through the subscription, since history rows only carry
     * `businessSubscriptionId`.
     */
    businessId: { type: "eq", column: "businessSubscription.businessId" },
    status: { type: "eq", column: "status" },
  },
  // A business owner sees only the history of businesses they own.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."businessSubscriptionId" IN (SELECT bs."id" FROM "business_subscriptions" bs JOIN "businesses" b ON b."id" = bs."businessId" WHERE b."userId" = :ownerUserId)`,
              { ownerUserId: userId },
            ),
        }
      : [],
};

@Injectable()
export class BusinessSubscriptionHistoryService {
  private readonly entity: IBoundEntityService<BusinessSubscriptionHistoryEntity>;

  constructor(entityService: EntityService) {
    this.entity = entityService.bind(
      BusinessSubscriptionHistoryEntity,
      BUSINESS_SUBSCRIPTION_HISTORY_QUERY,
    );
  }

  list(
    query: TBusinessSubscriptionHistoryListQuery,
  ): Promise<IPaginatedResponse<BusinessSubscriptionHistoryEntity>> {
    return this.entity.list(query);
  }

  async append(input: {
    businessSubscriptionId: string;
    status: ESubscriptionStatus;
    source: string;
    message?: string;
    metadata?: Record<string, unknown>;
    startDate: Date;
    endDate?: Date | null;
    occurredAt?: Date;
  }): Promise<BusinessSubscriptionHistoryEntity> {
    return this.entity.create({
      businessSubscriptionId: input.businessSubscriptionId,
      status: input.status,
      source: input.source,
      message: input.message ?? null,
      metadata: input.metadata ?? null,
      occurredAt: input.occurredAt ?? new Date(),
      startDate: input.startDate,
      endDate: input.endDate ?? null,
    });
  }
}
