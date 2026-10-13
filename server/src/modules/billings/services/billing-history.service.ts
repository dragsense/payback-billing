import { Injectable } from "@nestjs/common";
import {
  EBillingStatus,
  type IBillingCollectedSummary,
  type IPaginatedResponse,
  type TBillingCollectedQuery,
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
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class BillingHistoryService {
  private readonly entity: IBoundEntityService<BillingHistoryEntity>;

  constructor(entityService: EntityService) {
    this.entity = entityService.bind(BillingHistoryEntity, BILLING_HISTORY_QUERY);
  }

  list(query: {
    page: number;
    limit: number;
    billingId?: string;
  }): Promise<IPaginatedResponse<BillingHistoryEntity>> {
    return this.entity.list(query, { access: [] });
  }

  append(input: {
    billingId: string;
    status: EBillingStatus;
    source: string;
    message?: string;
    metadata?: Record<string, unknown>;
    occurredAt?: Date;
  }): Promise<BillingHistoryEntity> {
    return this.entity.create({
      billingId: input.billingId,
      status: input.status,
      source: input.source,
      message: input.message ?? null,
      metadata: input.metadata ?? null,
      occurredAt: input.occurredAt ?? new Date(),
    });
  }

  /**
   * Same as `append` but runs inside an existing transaction via `manager`.
   * Use this when the history row must commit or roll back with the payment.
   */
  appendInTx(
    manager: import("typeorm").EntityManager,
    input: {
      billingId: string;
      status: EBillingStatus;
      source: string;
      message?: string;
      metadata?: Record<string, unknown>;
      occurredAt?: Date;
    },
  ): Promise<BillingHistoryEntity> {
    return manager.getRepository(BillingHistoryEntity).save(
      manager.getRepository(BillingHistoryEntity).create({
        billingId: input.billingId,
        status: input.status,
        source: input.source,
        message: input.message ?? null,
        metadata: input.metadata ?? null,
        occurredAt: input.occurredAt ?? new Date(),
      }),
    );
  }

  /**
   * What a staff member collected, per currency, in a date window
   * (defaults to the last 30 days — same defaulting as the old
   * `getUserCollectedAmount`).
   *
   * The old system stamped `collectedBy` on each history row; here the
   * collector lives on `billings.collectedByUserId` (written by
   * `BillingsService.pay`), so the join runs through the billing. Only
   * payment events carrying `metadata.paidAmount` count.
   */
  async getCollectedSummary(
    userId: string,
    query: TBillingCollectedQuery,
  ): Promise<IBillingCollectedSummary> {
    const now = new Date();
    const fromDate = query.from
      ? new Date(query.from)
      : new Date(now.getTime() - THIRTY_DAYS_MS);
    const toDate = query.to ? new Date(query.to) : now;

    const rows = await this.entity
      .getRepository()
      .createQueryBuilder("billingHistory")
      .innerJoin("billingHistory.billing", "billing")
      .where("billing.collectedByUserId = :userId", { userId })
      // Payment events only — whether it is paid in full is not kept on them.
      .andWhere("billingHistory.source = :source", { source: "pay" })
      // Property paths, not raw SQL: the alias is mixed-case, and Postgres
      // lower-cases an unquoted `billingHistory` into a table that is not there.
      .andWhere("billingHistory.createdAt >= :fromDate", { fromDate })
      .andWhere("billingHistory.createdAt <= :toDate", { toDate })
      .select("billingHistory.metadata", "metadata")
      .addSelect('billing."billingCurrency"', "currency")
      .getRawMany<{
        metadata: Record<string, unknown> | null;
        currency: string | null;
      }>();

    const byCurrency = new Map<
      string,
      { totalCollected: number; totalCount: number }
    >();
    for (const row of rows) {
      const paidAmount = Number(row.metadata?.paidAmount);
      if (!Number.isFinite(paidAmount) || paidAmount <= 0) continue;
      const currency = row.currency ?? "UNKNOWN";
      const bucket = byCurrency.get(currency) ?? {
        totalCollected: 0,
        totalCount: 0,
      };
      bucket.totalCollected += paidAmount;
      bucket.totalCount += 1;
      byCurrency.set(currency, bucket);
    }

    const collectedByCurrency = [...byCurrency.entries()].map(
      ([currency, data]) => ({
        currency,
        totalCollected: Math.round(data.totalCollected * 100) / 100,
        totalCount: data.totalCount,
      }),
    );

    return {
      collectedByCurrency,
      totalCount: collectedByCurrency.reduce(
        (sum, item) => sum + item.totalCount,
        0,
      ),
    };
  }
}
