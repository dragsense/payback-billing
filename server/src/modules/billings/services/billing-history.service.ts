import { Injectable } from "@nestjs/common";
import {
  EBillingHistoryAction,
  EUserLevels,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { EntityService, type IBoundEntityService } from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { BillingHistoryEntity } from "../entities";

export const BILLING_HISTORY_QUERY: EntityQueryConfig = {
  alias: "billingHistory",
  searchable: ["source", "message"],
  sortable: ["createdAt", "occurredAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    billingId: { type: "eq", column: "billingId" },
  },
  // Same reach as billings: a client or business owner sees only the history
  // of their own companies' billings.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN || userLevel === EUserLevels.CLIENT
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."billingId" IN (SELECT b."id" FROM "billings" b JOIN "companies" c ON c."id" = b."companyId" WHERE c."userId" = :ownerUserId)`,
              { ownerUserId: userId },
            ),
        }
      : [],
};

@Injectable()
export class BillingHistoryService {
  private readonly entity: IBoundEntityService<BillingHistoryEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = entityService.bind(BillingHistoryEntity, BILLING_HISTORY_QUERY);
  }

  list(query: {
    page: number;
    limit: number;
    billingId?: string;
  }): Promise<IPaginatedResponse<BillingHistoryEntity>> {
    return this.entity.list(query);
  }

  append(input: {
    billingId: string;
    action: EBillingHistoryAction;
    source: string;
    message?: string;
    metadata?: Record<string, unknown>;
    occurredAt?: Date;
  }): Promise<BillingHistoryEntity> {
    return this.entity.create({
      billingId: input.billingId,
      action: input.action,
      source: input.source,
      message: input.message ?? null,
      metadata: input.metadata ?? null,
      occurredAt: input.occurredAt ?? new Date(),
    });
  }

  /**
   * Same as `append` but runs inside an existing transaction via `manager`.
   * Use this when the history row must commit or roll back with the payment.
   * Goes through `entityService.create` so the row gets the request's tenant
   * and user — a bare `manager.save` left them null, and the tenant-scoped
   * history list then hid the row.
   */
  appendInTx(
    manager: import("typeorm").EntityManager,
    input: {
      billingId: string;
      action: EBillingHistoryAction;
      source: string;
      message?: string;
      metadata?: Record<string, unknown>;
      occurredAt?: Date;
    },
  ): Promise<BillingHistoryEntity> {
    return this.entityService.create(
      BillingHistoryEntity,
      {
        billingId: input.billingId,
        action: input.action,
        source: input.source,
        message: input.message ?? null,
        metadata: input.metadata ?? null,
        occurredAt: input.occurredAt ?? new Date(),
      },
      undefined,
      manager,
    );
  }

}
