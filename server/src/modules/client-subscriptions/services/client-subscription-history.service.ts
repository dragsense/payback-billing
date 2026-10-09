import { Injectable } from "@nestjs/common";
import {
  EClientSubscriptionStatus,
  type IPaginatedResponse,
  type TClientSubscriptionHistoryListQuery,
} from "@payback-billing/contracts";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { ClientSubscriptionHistoryEntity } from "../entities";
import { ownClientScope } from "../own-client-scope";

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
    /**
     * A client holds many subscriptions, so this returns the whole timeline
     * across all of them — joined through the subscription, since history rows
     * only carry `clientClientSubscriptionId`.
     */
    clientId: { type: "eq", column: "clientSubscription.clientId" },
    status: { type: "eq", column: "status" },
  },
};

@Injectable()
export class ClientSubscriptionHistoryService {
  private readonly entity: IBoundEntityService<ClientSubscriptionHistoryEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = entityService.bind(
      ClientSubscriptionHistoryEntity,
      CLIENT_SUBSCRIPTION_HISTORY_QUERY,
    );
  }

  async list(
    query: TClientSubscriptionHistoryListQuery,
  ): Promise<IPaginatedResponse<ClientSubscriptionHistoryEntity>> {
    // Added on top of any `clientClientSubscriptionId`, so a client cannot
    // read another client's timeline by naming its subscription.
    const ownClientId = await ownClientScope(this.entityService);
    return this.entity.list(
      { ...query, ...(ownClientId ? { clientId: ownClientId } : {}) },
      { access: [] },
    );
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
