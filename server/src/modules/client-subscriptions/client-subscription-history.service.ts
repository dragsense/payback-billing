import { Injectable } from "@nestjs/common";
import {
  EClientSubscriptionStatus,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ClientSubscriptionHistoryEntity } from "./entities";

export const CLIENT_SUBSCRIPTION_HISTORY_QUERY: EntityQueryConfig = {
  alias: "clientSubscriptionHistory",
  searchable: ["source", "message"],
  sortable: ["createdAt", "occurredAt", "startDate"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    clientClientSubscriptionId: {
      type: "eq",
      column: "clientClientSubscriptionId",
    },
  },
};

/** Internal only — no controller, same shape as `BusinessSubscriptionHistoryService`. */
@Injectable()
export class ClientSubscriptionHistoryService {
  private readonly entity: IBoundEntityService<ClientSubscriptionHistoryEntity>;

  constructor(entityService: EntityService) {
    this.entity = entityService.bind(
      ClientSubscriptionHistoryEntity,
      CLIENT_SUBSCRIPTION_HISTORY_QUERY,
    );
  }

  list(query: {
    page: number;
    limit: number;
    clientClientSubscriptionId?: string;
  }): Promise<IPaginatedResponse<ClientSubscriptionHistoryEntity>> {
    return this.entity.list(query, { access: [] });
  }

  async getLatest(
    clientClientSubscriptionId: string,
  ): Promise<ClientSubscriptionHistoryEntity | null> {
    const page = await this.entity.list(
      {
        page: 1,
        limit: 1,
        clientClientSubscriptionId,
        sortBy: "createdAt",
        sortOrder: "DESC",
      },
      { access: [] },
    );
    return page.data[0] ?? null;
  }

  async append(input: {
    clientClientSubscriptionId: string;
    status: EClientSubscriptionStatus;
    source: string;
    message?: string;
    metadata?: Record<string, unknown>;
    startDate: Date;
    endDate?: Date | null;
    occurredAt?: Date;
  }): Promise<ClientSubscriptionHistoryEntity> {
    return this.entity.create({
      clientClientSubscriptionId: input.clientClientSubscriptionId,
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
