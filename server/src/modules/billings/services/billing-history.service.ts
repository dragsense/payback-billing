import { Injectable } from "@nestjs/common";
import {
  EBillingStatus,
  EClientReceiptStatus,
  type IBillingCollectedSummary,
  type IPaginatedResponse,
  type TBillingCollectedQuery,
} from "@payback-billing/contracts";
import { EntityService, type IBoundEntityService } from "../../../common/database";
import type { EntityQueryConfig } from "../../../common/query";
import { BillingHistoryEntity } from "../entities";
import { ClientReceiptEntity } from "../../client-receipts/entities/client-receipt.entity";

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
   * Posted receipts are the source of truth for current collections. Legacy
   * direct-payment history remains reportable after its collector is migrated
   * into the event metadata.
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

    const [receipts, legacyPayments] = await Promise.all([
      this.entity
        .getRepository()
        .manager.getRepository(ClientReceiptEntity)
        .createQueryBuilder("receipt")
        .where("receipt.status = :status", {
          status: EClientReceiptStatus.POSTED,
        })
        .andWhere("receipt.collectedByUserId = :userId", { userId })
        .andWhere("receipt.receiptDate >= :fromDate", { fromDate })
        .andWhere("receipt.receiptDate <= :toDate", { toDate })
        .select("receipt.currency", "currency")
        .addSelect("SUM(receipt.amount)", "totalCollected")
        .addSelect("COUNT(receipt.id)", "totalCount")
        .groupBy("receipt.currency")
        .getRawMany<{
          currency: string | null;
          totalCollected: string;
          totalCount: string;
        }>(),
      this.entity
      .getRepository()
      .createQueryBuilder("billingHistory")
      .innerJoin("billingHistory.billing", "billing")
      .where("billingHistory.source = :source", { source: "pay" })
      .andWhere(
        `billingHistory.metadata->>'collectedByUserId' = :userId`,
        { userId },
      )
      // Property paths, not raw SQL: the alias is mixed-case, and Postgres
      // lower-cases an unquoted `billingHistory` into a table that is not there.
      .andWhere("billingHistory.createdAt >= :fromDate", { fromDate })
      .andWhere("billingHistory.createdAt <= :toDate", { toDate })
      .select("billingHistory.metadata", "metadata")
      .addSelect('billing."billingCurrency"', "currency")
      .getRawMany<{
        metadata: Record<string, unknown> | null;
        currency: string | null;
      }>(),
    ]);

    const byCurrency = new Map<
      string,
      { totalCollected: number; totalCount: number }
    >();
    for (const row of receipts) {
      const paidAmount = Number(row.totalCollected);
      if (!Number.isFinite(paidAmount) || paidAmount <= 0) continue;
      const currency = row.currency ?? "UNKNOWN";
      const bucket = byCurrency.get(currency) ?? {
        totalCollected: 0,
        totalCount: 0,
      };
      bucket.totalCollected += paidAmount;
      bucket.totalCount += Number(row.totalCount);
      byCurrency.set(currency, bucket);
    }
    for (const row of legacyPayments) {
      const paidAmount = Number(
        row.metadata?.paymentAmount ?? row.metadata?.paidAmount,
      );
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
