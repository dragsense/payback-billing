import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EPermissionAction,
  EPurchaseReturnStatus,
  EPurchaseStatus,
  EResource,
  ESupplierPaymentStatus,
  type IPayablesAging,
  type IPayablesAgingRow,
  type ISupplierLedger,
  type ISupplierLedgerEntry,
  type TPayablesAgingQuery,
  type TSupplierLedgerQuery,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
import { dec, roundMoney } from "../inventory-movements";
import { PurchaseEntity } from "../purchases";
import { CurrencySettingsService } from "../settings";
import { SuppliersService } from "../suppliers";

type TAgingBuckets = Omit<
  IPayablesAgingRow,
  "supplierId" | "supplierCode" | "supplierName"
>;
type TAmountKey = Exclude<keyof TAgingBuckets, "currency">;

const AMOUNT_KEYS: TAmountKey[] = [
  "notDue",
  "days0To30",
  "days31To60",
  "days61To90",
  "daysOver90",
  "outstanding",
  "advances",
  "net",
];

const emptyBuckets = (currency: string): TAgingBuckets => ({
  currency,
  notDue: 0,
  days0To30: 0,
  days31To60: 0,
  days61To90: 0,
  daysOver90: 0,
  outstanding: 0,
  advances: 0,
  net: 0,
});

const num = (value: unknown): number => Number(value ?? 0) || 0;
const money = (value: Parameters<typeof roundMoney>[0]) =>
  roundMoney(value).toNumber();

/**
 * What is owed to suppliers, read from the documents that create and settle
 * it: a posted purchase invoice adds to a supplier's balance, a posted payment
 * (with the tax withheld from it) or purchase return takes away. Nothing is
 * stored here — the ledger and the aging are worked out each time, so they
 * cannot drift from the documents.
 *
 * Every figure is in the currency of the documents behind it. A supplier
 * traded with in two currencies has two ledgers and two aging rows; amounts
 * in different currencies are never added together.
 */
@Injectable()
export class PayablesService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly suppliers: SuppliersService,
    private readonly currencySettings: CurrencySettingsService,
  ) {}

  async onModuleInit() {
    // Reports only — there is nothing to create or edit.
    await this.permissions.ensureResource(EResource.PAYABLES, {
      actions: [EPermissionAction.READ],
    });
  }

  private rows<T>(sql: string, params: unknown[]): Promise<T[]> {
    return this.entityService.getManager(PurchaseEntity).query(sql, params);
  }

  /**
   * One supplier's ledger in one currency: an opening balance, then every
   * invoice, payment and return in the range with the balance after each.
   */
  async ledger(
    supplierId: string,
    query: TSupplierLedgerQuery,
  ): Promise<ISupplierLedger> {
    // Tenant-checked: an id from another business is a 404 here.
    const supplier = await this.suppliers.get(supplierId);
    const currency = query.currency ?? supplier.openingBalanceCurrency;
    const from = query.from ? new Date(`${query.from}T00:00:00.000Z`) : null;
    const to = query.to ? new Date(`${query.to}T23:59:59.999Z`) : null;

    const used = await this.rows<{ currency: string }>(
      `SELECT DISTINCT "currency" FROM (
         SELECT p."currency" FROM "purchases" p
           WHERE p."supplierId" = $1 AND p."deletedAt" IS NULL
             AND p."status" = '${EPurchaseStatus.POSTED}'
         UNION SELECT sp."currency" FROM "supplier_payments" sp
           WHERE sp."supplierId" = $1 AND sp."deletedAt" IS NULL
             AND sp."status" = '${ESupplierPaymentStatus.POSTED}'
         UNION SELECT pr."currency" FROM "purchase_returns" pr
           WHERE pr."supplierId" = $1 AND pr."deletedAt" IS NULL
             AND pr."status" = '${EPurchaseReturnStatus.POSTED}'
       ) documents`,
      [supplierId],
    );
    const currencies = [
      ...new Set([
        supplier.openingBalanceCurrency,
        ...used.map((row) => row.currency),
        currency,
      ]),
    ].sort();

    // The supplier's own opening balance belongs to one currency's ledger.
    // Everything before the range is folded into the opening balance.
    let opening = dec(
      currency === supplier.openingBalanceCurrency ? supplier.openingBalance : 0,
    );
    if (from) {
      const [before] = await this.rows<{
        purchases: string;
        payments: string;
        returns: string;
      }>(
        `SELECT
           (SELECT COALESCE(SUM(p."totalAmount"), 0) FROM "purchases" p
             WHERE p."supplierId" = $1 AND p."deletedAt" IS NULL
               AND p."currency" = $3
               AND p."status" = '${EPurchaseStatus.POSTED}'
               AND p."purchaseDate" < $2) AS "purchases",
           (SELECT COALESCE(SUM(sp."amount" + sp."withholdingTaxAmount"), 0)
             FROM "supplier_payments" sp
             WHERE sp."supplierId" = $1 AND sp."deletedAt" IS NULL
               AND sp."currency" = $3
               AND sp."status" = '${ESupplierPaymentStatus.POSTED}'
               AND sp."paymentDate" < $2) AS "payments",
           (SELECT COALESCE(SUM(pr."totalAmount"), 0) FROM "purchase_returns" pr
             WHERE pr."supplierId" = $1 AND pr."deletedAt" IS NULL
               AND pr."currency" = $3
               AND pr."status" = '${EPurchaseReturnStatus.POSTED}'
               AND pr."returnDate" < $2) AS "returns"`,
        [supplierId, from, currency],
      );
      opening = opening
        .plus(num(before?.purchases))
        .minus(num(before?.payments))
        .minus(num(before?.returns));
    }

    const range = `AND ($2::timestamptz IS NULL OR d >= $2) AND ($3::timestamptz IS NULL OR d <= $3)`;
    const lines = await this.rows<{
      date: Date;
      type: "purchase" | "payment" | "purchase_return";
      referenceId: string;
      documentNo: string;
      detail: string | null;
      debit: string;
      credit: string;
    }>(
      `SELECT * FROM (
         SELECT p."purchaseDate" AS d, p."purchaseDate" AS "date",
                'purchase' AS "type", p."id" AS "referenceId",
                p."documentNo" AS "documentNo",
                p."supplierInvoiceNo" AS "detail",
                0 AS "debit", p."totalAmount" AS "credit",
                p."createdAt" AS "createdAt"
         FROM "purchases" p
         WHERE p."supplierId" = $1 AND p."deletedAt" IS NULL
           AND p."currency" = $4
           AND p."status" = '${EPurchaseStatus.POSTED}'
         UNION ALL
         SELECT sp."paymentDate" AS d, sp."paymentDate" AS "date",
                'payment' AS "type", sp."id" AS "referenceId",
                sp."documentNo" AS "documentNo",
                COALESCE(sp."chequeNo", sp."reference") AS "detail",
                sp."amount" + sp."withholdingTaxAmount" AS "debit",
                0 AS "credit", sp."createdAt" AS "createdAt"
         FROM "supplier_payments" sp
         WHERE sp."supplierId" = $1 AND sp."deletedAt" IS NULL
           AND sp."currency" = $4
           AND sp."status" = '${ESupplierPaymentStatus.POSTED}'
         UNION ALL
         SELECT pr."returnDate" AS d, pr."returnDate" AS "date",
                'purchase_return' AS "type", pr."id" AS "referenceId",
                pr."documentNo" AS "documentNo", pr."reason" AS "detail",
                pr."totalAmount" AS "debit", 0 AS "credit",
                pr."createdAt" AS "createdAt"
         FROM "purchase_returns" pr
         WHERE pr."supplierId" = $1 AND pr."deletedAt" IS NULL
           AND pr."currency" = $4
           AND pr."status" = '${EPurchaseReturnStatus.POSTED}'
       ) lines
       WHERE TRUE ${range}
       ORDER BY d ASC, "createdAt" ASC`,
      [supplierId, from, to, currency],
    );

    let balance = opening;
    let totalDebit = dec(0);
    let totalCredit = dec(0);
    const entries: ISupplierLedgerEntry[] = lines.map((line) => {
      balance = balance.plus(num(line.credit)).minus(num(line.debit));
      totalDebit = totalDebit.plus(num(line.debit));
      totalCredit = totalCredit.plus(num(line.credit));
      return {
        date: line.date,
        type: line.type,
        referenceId: line.referenceId,
        documentNo: line.documentNo,
        detail: line.detail,
        debit: money(num(line.debit)),
        credit: money(num(line.credit)),
        balance: money(balance),
      };
    });

    return {
      supplier: { id: supplier.id, code: supplier.code, name: supplier.name },
      currency,
      currencies,
      dateRange: { from: query.from ?? null, to: query.to ?? null },
      openingBalance: money(opening),
      entries,
      totalDebit: money(totalDebit),
      totalCredit: money(totalCredit),
      closingBalance: money(balance),
    };
  }

  /**
   * Every supplier's unpaid invoices by how far past due they are, with the
   * advances paid to them set against the total — one row per supplier and
   * currency.
   *
   * A supplier's opening balance — what was already owed on day one — has no
   * invoice and no due date, so it is counted in the oldest bucket of its
   * currency.
   */
  async aging(query: TPayablesAgingQuery): Promise<IPayablesAging> {
    const tenantId = RequestContext.get("tenantId") ?? null;
    const currency =
      query.currency ?? (await this.currencySettings.get()).defaultCurrency;
    const params = [tenantId, query.supplierId ?? null, currency];
    const scope = (alias: string) =>
      `${alias}."tenantId" IS NOT DISTINCT FROM $1 AND ${alias}."deletedAt" IS NULL`;

    const rows = await this.rows<
      { id: string; code: string; name: string; currency: string } & Record<
        "opening" | "notDue" | "d30" | "d60" | "d90" | "over" | "advances",
        string
      >
    >(
      `WITH invoices AS (
         SELECT p."supplierId", p."currency",
                p."totalAmount" - p."paidAmount" AS owed,
                CURRENT_DATE - COALESCE(p."dueDate", p."purchaseDate"::date) AS age
         FROM "purchases" p
         WHERE ${scope("p")}
           AND p."status" = '${EPurchaseStatus.POSTED}'
           AND p."totalAmount" > p."paidAmount"
       ),
       aged AS (
         SELECT "supplierId", "currency",
                COALESCE(SUM(owed) FILTER (WHERE age < 0), 0) AS "notDue",
                COALESCE(SUM(owed) FILTER (WHERE age BETWEEN 0 AND 30), 0) AS "d30",
                COALESCE(SUM(owed) FILTER (WHERE age BETWEEN 31 AND 60), 0) AS "d60",
                COALESCE(SUM(owed) FILTER (WHERE age BETWEEN 61 AND 90), 0) AS "d90",
                COALESCE(SUM(owed) FILTER (WHERE age > 90), 0) AS "over"
         FROM invoices GROUP BY "supplierId", "currency"
       ),
       advances AS (
         SELECT credits."supplierId", credits."currency",
                SUM(credits."amount") AS "advances"
         FROM (
           SELECT sp."supplierId", sp."currency",
                  sp."unallocatedAmount" AS "amount"
           FROM "supplier_payments" sp
           WHERE ${scope("sp")}
             AND sp."status" = '${ESupplierPaymentStatus.POSTED}'
           UNION ALL
           -- What a return could not take off an invoice is held as a credit.
           SELECT pr."supplierId", pr."currency",
                  pr."unappliedAmount" AS "amount"
           FROM "purchase_returns" pr
           WHERE ${scope("pr")}
             AND pr."status" = '${EPurchaseReturnStatus.POSTED}'
         ) credits
         GROUP BY credits."supplierId", credits."currency"
         HAVING SUM(credits."amount") <> 0
       ),
       openings AS (
         SELECT s."id" AS "supplierId",
                s."openingBalanceCurrency" AS "currency",
                s."openingBalance" AS "opening"
         FROM "suppliers" s
         WHERE ${scope("s")} AND s."openingBalance" <> 0
       ),
       pairs AS (
         SELECT "supplierId", "currency" FROM aged
         UNION SELECT "supplierId", "currency" FROM advances
         UNION SELECT "supplierId", "currency" FROM openings
       )
       SELECT s."id", s."code", s."name", k."currency",
              COALESCE(o."opening", 0) AS "opening",
              COALESCE(a."notDue", 0) AS "notDue",
              COALESCE(a."d30", 0) AS "d30",
              COALESCE(a."d60", 0) AS "d60",
              COALESCE(a."d90", 0) AS "d90",
              COALESCE(a."over", 0) AS "over",
              COALESCE(v."advances", 0) AS "advances"
       FROM pairs k
       JOIN "suppliers" s ON s."id" = k."supplierId"
       LEFT JOIN aged a
         ON a."supplierId" = k."supplierId" AND a."currency" = k."currency"
       LEFT JOIN advances v
         ON v."supplierId" = k."supplierId" AND v."currency" = k."currency"
       LEFT JOIN openings o
         ON o."supplierId" = k."supplierId" AND o."currency" = k."currency"
       WHERE ${scope("s")}
         AND ($2::uuid IS NULL OR s."id" = $2)
         AND k."currency" = $3
       ORDER BY s."name" ASC`,
      params,
    );

    const totals = new Map<string, TAgingBuckets>();
    const result: IPayablesAgingRow[] = rows.map((row) => {
      const buckets = emptyBuckets(row.currency);
      buckets.notDue = money(num(row.notDue));
      buckets.days0To30 = money(num(row.d30));
      buckets.days31To60 = money(num(row.d60));
      buckets.days61To90 = money(num(row.d90));
      buckets.daysOver90 = money(dec(num(row.over)).plus(num(row.opening)));
      buckets.advances = money(num(row.advances));
      buckets.outstanding = money(
        dec(buckets.notDue)
          .plus(buckets.days0To30)
          .plus(buckets.days31To60)
          .plus(buckets.days61To90)
          .plus(buckets.daysOver90),
      );
      buckets.net = money(dec(buckets.outstanding).minus(buckets.advances));

      const total = totals.get(row.currency) ?? emptyBuckets(row.currency);
      for (const key of AMOUNT_KEYS) {
        total[key] = money(dec(total[key]).plus(buckets[key]));
      }
      totals.set(row.currency, total);

      return {
        supplierId: row.id,
        supplierCode: row.code,
        supplierName: row.name,
        ...buckets,
      };
    });

    return {
      asOf: new Date().toISOString().slice(0, 10),
      currency,
      rows: result,
      totals: [...totals.values()].sort((a, b) =>
        a.currency.localeCompare(b.currency),
      ),
    };
  }
}
