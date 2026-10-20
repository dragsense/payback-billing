import { Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import {
  BASE_CURRENCY,
  EBillingStatus,
  EBillingType,
  EClientReceiptStatus,
  EPermissionAction,
  EResource,
  type IClientLedger,
  type IClientLedgerEntry,
  type IReceivablesAging,
  type IReceivablesAgingRow,
  type TClientLedgerQuery,
  type TReceivablesAgingQuery,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
import { BillingEntity } from "../billings";
import { CompaniesService } from "../companies";
import { CurrencySettingsService } from "../settings";
import {
  agingBuckets,
  runLedger,
  type TLedgerLine,
} from "./lib/client-ledger";

const num = (value: unknown): number => Number(value ?? 0) || 0;

/** What a client is charged on: an invoice, or a debit note raised to them. */
const CHARGES = `b."type" IN ('${EBillingType.SALE_INVOICE}', '${EBillingType.DEBIT_NOTE}')
  AND b."status" NOT IN ('${EBillingStatus.CANCELLED}', '${EBillingStatus.REFUNDED}')`;

/** The credit notes that still stand. */
const CREDIT_NOTES = `b."type" = '${EBillingType.CREDIT_NOTE}'
  AND b."status" <> '${EBillingStatus.CANCELLED}'`;

const POSTED = `'${EClientReceiptStatus.POSTED}'`;

/**
 * When a billing was last paid: the latest payment in its history. One
 * recorded before the history was kept falls back to when it last changed.
 */
const PAID_ON = `COALESCE(
  (SELECT MAX(COALESCE(h."occurredAt", h."createdAt")) FROM "billing_history" h
    WHERE h."billingId" = b."id" AND h."action" = 'PAYMENT_RECEIVED'),
  b."updatedAt")`;

/**
 * What of an invoice's paid amount was paid on the invoice itself — the rest
 * came from receipts allocated to it and credit notes set against it, which
 * have ledger lines of their own.
 */
const PAID_DIRECTLY = `(COALESCE(b."paidAmount", 0)
  - COALESCE((SELECT SUM(a."amount") FROM "client_receipt_allocations" a
      JOIN "client_receipts" r ON r."id" = a."clientReceiptId"
      WHERE a."billingId" = b."id" AND a."deletedAt" IS NULL
        AND r."deletedAt" IS NULL AND r."status" = ${POSTED}), 0)
  - COALESCE((SELECT SUM(c."creditAppliedAmount") FROM "billings" c
      WHERE c."creditAppliedBillingId" = b."id" AND c."deletedAt" IS NULL
        AND c."status" <> '${EBillingStatus.CANCELLED}'), 0))`;

/**
 * What clients owe, read from the documents that create and settle it: an
 * invoice or a debit note adds to a client's balance; a receipt, a payment
 * recorded on the invoice or a credit note takes away. Nothing is stored here
 * — the ledger and the aging are worked out each
 * time, so they cannot drift from the documents.
 *
 * A client is the company their invoices are addressed to. Every figure is in
 * the currency of the documents behind it: a client invoiced in two
 * currencies has two ledgers and two aging rows, and amounts in different
 * currencies are never added together.
 */
@Injectable()
export class ReceivablesService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly companies: CompaniesService,
    private readonly currencySettings: CurrencySettingsService,
  ) {}

  async onModuleInit() {
    // Reports only — there is nothing to create or edit.
    await this.permissions.ensureResource(EResource.RECEIVABLES, {
      actions: [EPermissionAction.READ],
    });
  }

  private rows<T>(sql: string, params: unknown[]): Promise<T[]> {
    return this.entityService.getManager(BillingEntity).query(sql, params);
  }

  /** A table's rows of this business that are not deleted. */
  private scope(alias: string): string {
    return `${alias}."tenantId" IS NOT DISTINCT FROM $1 AND ${alias}."deletedAt" IS NULL`;
  }

  /**
   * One client's ledger in one currency: an opening balance, then every
   * invoice, receipt, credit note and payment in the range with the balance
   * after each.
   */
  async ledger(
    companyId: string,
    query: TClientLedgerQuery,
  ): Promise<IClientLedger> {
    // Tenant-checked: a company of another business is not found here.
    const company = await this.companies.findById(companyId);
    if (!company) throw new NotFoundException("Client not found");

    const tenantId = RequestContext.get("tenantId") ?? null;
    const used = await this.rows<{ currency: string }>(
      `SELECT "currency" FROM (
         SELECT b."billingCurrency"::text AS "currency", MAX(b."issueDate") AS "last"
         FROM "billings" b
         WHERE ${this.scope("b")} AND b."companyId" = $2
         GROUP BY b."billingCurrency"
         UNION ALL
         SELECT r."currency", MAX(r."receiptDate") AS "last"
         FROM "client_receipts" r
         WHERE ${this.scope("r")} AND r."companyId" = $2 AND r."status" = ${POSTED}
         GROUP BY r."currency"
       ) documents
       ORDER BY "last" DESC`,
      [tenantId, companyId],
    );
    // Blank is the currency the client was last invoiced or paid in.
    const currency =
      query.currency ??
      used[0]?.currency ??
      BASE_CURRENCY;
    const currencies = [
      ...new Set([
        ...used.map((row) => row.currency),
        currency,
      ]),
    ].sort();

    const from = query.from ? new Date(`${query.from}T00:00:00.000Z`) : null;
    const to = query.to ? new Date(`${query.to}T23:59:59.999Z`) : null;

    const own = `${this.scope("b")} AND b."companyId" = $2
      AND b."billingCurrency"::text = $3`;
    const lines = await this.rows<{
      date: Date;
      type: IClientLedgerEntry["type"];
      referenceId: string;
      documentNo: string | null;
      detail: string | null;
      debit: string;
      credit: string;
    }>(
      `SELECT * FROM (
         SELECT b."issueDate" AS "date",
                CASE WHEN b."type" = '${EBillingType.DEBIT_NOTE}'
                  THEN 'debit_note' ELSE 'invoice' END AS "type",
                b."id" AS "referenceId", b."invoiceRef" AS "documentNo",
                b."title" AS "detail",
                b."amount" AS "debit", 0 AS "credit", b."createdAt" AS "createdAt"
         FROM "billings" b
         WHERE ${own} AND ${CHARGES}
         UNION ALL
         -- Paid on the invoice itself: one line for what it was paid that way.
         SELECT ${PAID_ON} AS "date", 'invoice_payment' AS "type",
                b."id" AS "referenceId", b."invoiceRef" AS "documentNo",
                b."title" AS "detail",
                0 AS "debit", ${PAID_DIRECTLY} AS "credit",
                b."createdAt" AS "createdAt"
         FROM "billings" b
         WHERE ${own} AND ${CHARGES} AND ${PAID_DIRECTLY} > 0
         UNION ALL
         SELECT r."receiptDate" AS "date", 'receipt' AS "type",
                r."id" AS "referenceId", r."documentNo" AS "documentNo",
                COALESCE(r."chequeNo", r."reference") AS "detail",
                0 AS "debit",
                GREATEST(r."amount", r."allocatedAmount") AS "credit",
                r."createdAt" AS "createdAt"
         FROM "client_receipts" r
         WHERE ${this.scope("r")} AND r."companyId" = $2 AND r."currency" = $3
           AND r."status" = ${POSTED}
         UNION ALL
         -- Part of a receipt's advance paid back: the client is owed that less.
         SELECT f."refundDate" AS "date", 'advance_refund' AS "type",
                f."id" AS "referenceId", f."documentNo" AS "documentNo",
                r."documentNo" AS "detail",
                f."amount" AS "debit", 0 AS "credit",
                f."createdAt" AS "createdAt"
         FROM "client_receipt_refunds" f
         JOIN "client_receipts" r ON r."id" = f."clientReceiptId"
         WHERE ${this.scope("f")} AND r."deletedAt" IS NULL
           AND r."companyId" = $2 AND r."currency" = $3
           AND r."status" = ${POSTED}
         UNION ALL
         SELECT b."issueDate" AS "date", 'credit_note' AS "type",
                b."id" AS "referenceId", b."invoiceRef" AS "documentNo",
                b."title" AS "detail",
                0 AS "debit", b."amount" AS "credit", b."createdAt" AS "createdAt"
         FROM "billings" b
         WHERE ${own} AND ${CREDIT_NOTES}
         UNION ALL
         -- A credit note that was paid: its money went back to the client.
         SELECT ${PAID_ON} AS "date", 'refund' AS "type",
                b."id" AS "referenceId", b."invoiceRef" AS "documentNo",
                b."title" AS "detail",
                b."paidAmount" AS "debit", 0 AS "credit", b."createdAt" AS "createdAt"
         FROM "billings" b
         WHERE ${own} AND ${CREDIT_NOTES} AND COALESCE(b."paidAmount", 0) > 0
       ) lines
       WHERE ($4::timestamptz IS NULL OR "date" <= $4)
       ORDER BY "date" ASC, "createdAt" ASC`,
      [tenantId, companyId, currency, to],
    );

    const ledger = runLedger(
      lines.map(
        (line): TLedgerLine => ({
          date: new Date(line.date),
          type: line.type,
          referenceId: line.referenceId,
          documentNo: line.documentNo,
          detail: line.detail,
          debit: num(line.debit),
          credit: num(line.credit),
        }),
      ),
      from,
      0,
    );

    return {
      company: {
        id: company.id,
        name: company.companyName ?? company.user?.fullName ?? "",
      },
      currency,
      currencies,
      dateRange: { from: query.from ?? null, to: query.to ?? null },
      ...ledger,
    };
  }

  /**
   * Every client's unpaid invoices by how far past due they are, with the
   * advances and credit they hold set against the total — one row per client
   * and currency.
   */
  async aging(query: TReceivablesAgingQuery): Promise<IReceivablesAging> {
    const tenantId = RequestContext.get("tenantId") ?? null;
    const currency =
      query.currency ?? (await this.currencySettings.get()).defaultCurrency;

    const { page, limit } = query;
    const search = query.search?.trim() || null;

    type TAmounts = Record<
      "notDue" | "d30" | "d60" | "d90" | "over" | "advances",
      string
    >;
    // One row per client on the page, each carrying the count the search
    // matches and, on the first page, the totals over every client. A page past the end still
    // gets one row — with no client — so the totals always come back.
    const rows = await this.rows<
      { id: string | null; name: string | null; matched: string } & TAmounts &
        Record<`t_${keyof TAmounts}` | "clients", string>
    >(
      `WITH invoices AS (
         SELECT b."companyId", b."billingCurrency"::text AS "currency",
                b."amount" - COALESCE(b."paidAmount", 0) AS owed,
                CURRENT_DATE - b."dueDate"::date AS age
         FROM "billings" b
         WHERE ${this.scope("b")} AND b."companyId" IS NOT NULL
           AND b."billingCurrency"::text = $3
           AND ${CHARGES}
           AND b."amount" > COALESCE(b."paidAmount", 0)
       ),
       aged AS (
         SELECT "companyId", "currency",
                COALESCE(SUM(owed) FILTER (WHERE age < 0), 0) AS "notDue",
                COALESCE(SUM(owed) FILTER (WHERE age BETWEEN 0 AND 30), 0) AS "d30",
                COALESCE(SUM(owed) FILTER (WHERE age BETWEEN 31 AND 60), 0) AS "d60",
                COALESCE(SUM(owed) FILTER (WHERE age BETWEEN 61 AND 90), 0) AS "d90",
                COALESCE(SUM(owed) FILTER (WHERE age > 90), 0) AS "over"
         FROM invoices GROUP BY "companyId", "currency"
       ),
       credits AS (
         SELECT held."companyId", held."currency", SUM(held."amount") AS "advances"
         FROM (
           -- Received and not yet set against an invoice.
           SELECT r."companyId", r."currency", r."unallocatedAmount" AS "amount"
           FROM "client_receipts" r
           WHERE ${this.scope("r")} AND r."status" = ${POSTED}
             AND r."currency" = $3
           UNION ALL
           -- A credit note is the client's credit until it is set against an
           -- invoice or paid back to them.
           SELECT b."companyId", b."billingCurrency"::text AS "currency",
                  b."amount" - COALESCE(b."paidAmount", 0)
                    - b."creditAppliedAmount" AS "amount"
           FROM "billings" b
           WHERE ${this.scope("b")} AND b."companyId" IS NOT NULL
             AND b."billingCurrency"::text = $3
             AND ${CREDIT_NOTES}
         ) held
         GROUP BY held."companyId", held."currency"
         HAVING SUM(held."amount") <> 0
       ),
       pairs AS (
         SELECT "companyId", "currency" FROM aged
         UNION SELECT "companyId", "currency" FROM credits
       ),
       clients AS (
         SELECT c."id", c."companyName" AS "name",
                COALESCE(a."notDue", 0) AS "notDue",
                COALESCE(a."d30", 0) AS "d30",
                COALESCE(a."d60", 0) AS "d60",
                COALESCE(a."d90", 0) AS "d90",
                COALESCE(a."over", 0) AS "over",
                COALESCE(v."advances", 0) AS "advances"
         FROM pairs k
         JOIN "companies" c ON c."id" = k."companyId"
         LEFT JOIN aged a
           ON a."companyId" = k."companyId" AND a."currency" = k."currency"
         LEFT JOIN credits v
           ON v."companyId" = k."companyId" AND v."currency" = k."currency"
         WHERE ($2::uuid IS NULL OR c."id" = $2)
       ),
       matched AS (
         SELECT * FROM clients
         WHERE $4::text IS NULL
            OR strpos(lower(COALESCE("name", '')), lower($4::text)) > 0
       ),
       -- Summed on the first page only; later pages keep the first's.
       sums AS (
         SELECT COUNT(*) AS "clients",
                COALESCE(SUM("notDue"), 0) AS "t_notDue",
                COALESCE(SUM("d30"), 0) AS "t_d30",
                COALESCE(SUM("d60"), 0) AS "t_d60",
                COALESCE(SUM("d90"), 0) AS "t_d90",
                COALESCE(SUM("over"), 0) AS "t_over",
                COALESCE(SUM("advances"), 0) AS "t_advances"
         FROM clients
         WHERE $7::boolean
       )
       SELECT s.*, p.*, (SELECT COUNT(*) FROM matched) AS "matched"
       FROM sums s
       LEFT JOIN (
         SELECT * FROM matched
         ORDER BY "name" ASC NULLS LAST, "id"
         LIMIT $5 OFFSET $6
       ) p ON true
       ORDER BY p."name" ASC NULLS LAST, p."id"`,
      [
        tenantId,
        query.companyId ?? null,
        currency,
        search,
        limit,
        (page - 1) * limit,
        page === 1,
      ],
    );

    const first = rows[0];
    const total = num(first?.matched);
    const lastPage = Math.ceil(total / limit);
    const result: IReceivablesAgingRow[] = rows
      .filter((row) => row.id)
      .map((row) => ({
        companyId: row.id as string,
        companyName: row.name ?? "",
        ...agingBuckets(currency, {
          notDue: num(row.notDue),
          days0To30: num(row.d30),
          days31To60: num(row.d60),
          days61To90: num(row.d90),
          daysOver90: num(row.over),
          advances: num(row.advances),
        }),
      }));

    return {
      asOf: new Date().toISOString().slice(0, 10),
      currency,
      rows: result,
      totals:
        page > 1
          ? null
          : first && num(first.clients) > 0
          ? [
              agingBuckets(currency, {
                notDue: num(first.t_notDue),
                days0To30: num(first.t_d30),
                days31To60: num(first.t_d60),
                days61To90: num(first.t_d90),
                daysOver90: num(first.t_over),
                advances: num(first.t_advances),
              }),
            ]
          : [],
      total,
      page,
      limit,
      lastPage,
      hasNextPage: page < lastPage,
      hasPrevPage: page > 1,
    };
  }
}
