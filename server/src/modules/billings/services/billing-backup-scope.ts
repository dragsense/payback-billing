import type { SelectQueryBuilder } from "typeorm";
import type { BillingEntity } from "../entities";

export type BillingBackupScope = {
  tenantId: string | null;
  /** Recipient filter (detail pages) — the owner of the billed company. */
  userId: string | null;
  /**
   * One company (its own detail page). Narrower than `userId`, which covers
   * every company that owner holds — a company page should back up its own
   * billings and nobody else's.
   */
  companyId?: string | null;
  /** Stored backup filters — see `BillingBackupEntity.filters`. */
  filters: Record<string, string> | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The billings a backup covers. Shared by the backup job and the create
 * dialog's preview, so the count the user sees is what gets backed up.
 */
export function applyBackupScope(
  qb: SelectQueryBuilder<BillingEntity>,
  scope: BillingBackupScope,
): SelectQueryBuilder<BillingEntity> {
  qb.where("billing.deletedAt IS NULL");

  if (scope.tenantId) {
    qb.andWhere("billing.tenantId = :tenantId", { tenantId: scope.tenantId });
  } else {
    qb.andWhere("billing.tenantId IS NULL");
  }
  if (scope.companyId) {
    qb.andWhere('billing."companyId" = :companyId', {
      companyId: scope.companyId,
    });
  } else if (scope.userId) {
    // Covers every company that user owns, not just one.
    qb.leftJoin("billing.company", "scopeCompany").andWhere(
      "scopeCompany.userId = :userId",
      { userId: scope.userId },
    );
  }

  const f = scope.filters ?? {};
  if (f.status) qb.andWhere("billing.status = :status", { status: f.status });
  if (f.type) qb.andWhere("billing.type = :type", { type: f.type });
  if (f.billingCurrency) {
    qb.andWhere('billing."billingCurrency" = :currency', {
      currency: f.billingCurrency,
    });
  }
  // "To" dates are whole days — include everything before the next day.
  if (f.issueDateFrom) {
    qb.andWhere('billing."issueDate" >= :issueFrom', {
      issueFrom: new Date(f.issueDateFrom),
    });
  }
  if (f.issueDateTo) {
    qb.andWhere('billing."issueDate" < :issueTo', {
      issueTo: new Date(new Date(f.issueDateTo).getTime() + DAY_MS),
    });
  }
  if (f.dueDateFrom) {
    qb.andWhere('billing."dueDate" >= :dueFrom', {
      dueFrom: new Date(f.dueDateFrom),
    });
  }
  if (f.dueDateTo) {
    qb.andWhere('billing."dueDate" < :dueTo', {
      dueTo: new Date(new Date(f.dueDateTo).getTime() + DAY_MS),
    });
  }
  return qb;
}
