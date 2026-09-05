import { Injectable } from "@nestjs/common";
import {
  ESubscriptionStatus,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessSubscriptionHistoryEntity } from "./entities";

export const BUSINESS_SUBSCRIPTION_HISTORY_QUERY: EntityQueryConfig = {
  alias: "businessSubscriptionHistory",
  searchable: ["source", "message"],
  sortable: ["createdAt", "occurredAt", "startDate"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    businessSubscriptionId: { type: "eq", column: "businessSubscriptionId" },
  },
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

  list(query: {
    page: number;
    limit: number;
    businessSubscriptionId?: string;
  }): Promise<IPaginatedResponse<BusinessSubscriptionHistoryEntity>> {
    return this.entity.list(query, { access: [] });
  }

  async getLatest(
    businessSubscriptionId: string,
  ): Promise<BusinessSubscriptionHistoryEntity | null> {
    const page = await this.entity.list(
      {
        page: 1,
        limit: 1,
        businessSubscriptionId,
        sortBy: "createdAt",
        sortOrder: "DESC",
      },
      { access: [] },
    );
    return page.data[0] ?? null;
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
