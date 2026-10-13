import {
  BASE_CURRENCY,
  EBillingStatus,
  EBillingType,
  EClientReceiptStatus,
  EInventoryMovementType,
  EInventoryReport,
  EPurchaseReturnStatus,
  EPurchaseStatus,
  EReportGroup,
  ESupplierPaymentStatus,
} from "@payback-billing/contracts";
import { billingPaymentSql } from "../../billings/lib/payment-sql";
import { column, type TReportDefinition } from "./report-table";

/** How far ahead "near expiry" looks, and how long unsold makes stock dead. */
export const DEFAULT_EXPIRY_DAYS = 90;
export const DEFAULT_DEAD_STOCK_DAYS = 90;

/** A table's rows of this business that are not deleted. */
const live = (alias: string) =>
  `${alias}."tenantId" IS NOT DISTINCT FROM $1 AND ${alias}."deletedAt" IS NULL`;

/** `$n` is optional: when it is null the condition lets everything through. */
const optional = (expression: string, index: number, cast = "uuid") =>
  `($${index}::${cast} IS NULL OR ${expression} = $${index})`;

const between = (expression: string, from: number, to: number) =>
  `($${from}::timestamptz IS NULL OR ${expression} >= $${from})
   AND ($${to}::timestamptz IS NULL OR ${expression} <= $${to})`;

/**
 * Product lines of the sales invoices that still stand and carry a cost.
 * Costs are kept in the base currency, so profit is only worked out against
 * invoices in it — a margin across two currencies would be a made-up number.
 */
const COSTED_SALE_LINES = `
  FROM "billing_line_items" li
  JOIN "billings" b ON b."id" = li."billingId"
  JOIN "products" p ON p."id" = li."productId"
  WHERE ${live("b")}
    AND li."deletedAt" IS NULL
    AND b."billingCurrency" = '${BASE_CURRENCY}'
    AND b."type" = '${EBillingType.SALE_INVOICE}'
    AND b."status" NOT IN ('${EBillingStatus.CANCELLED}', '${EBillingStatus.REFUNDED}')
    AND li."costAmount" IS NOT NULL
    AND li."stockReturnedAt" IS NULL
    AND ${between(`b."issueDate"`, 2, 3)}`;

const margin = `CASE WHEN SUM(li."quantity" * li."unitPrice") > 0
  THEN ROUND(
    (SUM(li."quantity" * li."unitPrice") - SUM(li."costAmount"))
      / SUM(li."quantity" * li."unitPrice") * 100, 2)
  ELSE 0 END`;


/** The sales invoices that still stand. */
const SALE = `b."type" = '${EBillingType.SALE_INVOICE}'
  AND b."status" NOT IN ('${EBillingStatus.CANCELLED}', '${EBillingStatus.REFUNDED}')`;

/** Product lines of those invoices, in the range. */
const SALE_PRODUCT_LINES = `
  FROM "billing_line_items" li
  JOIN "billings" b ON b."id" = li."billingId"
  JOIN "products" p ON p."id" = li."productId"
  LEFT JOIN "product_categories" pc ON pc."id" = p."categoryId"
  WHERE ${live("b")} AND li."deletedAt" IS NULL AND ${SALE}
    AND ${between(`b."issueDate"`, 2, 3)}`;

/**
 * Sales, read from the billings. An invoice is in whatever currency it was
 * raised in, so every figure here carries its currency and nothing is added
 * across two of them.
 */
const SALES_REPORTS: TReportDefinition[] = [
  {
    report: EInventoryReport.CLIENTS_SUMMARY,
    group: EReportGroup.SALES,
    title: "All clients — billed, paid and owed",
    usesFilters: ["dateRange", "clientId", "currency"],
    needsCost: false,
    columns: [
      column.text("client", "Client"),
      column.text("clientType", "Type"),
      column.text("currency", "Currency"),
      column.number("invoices", "Invoices"),
      column.moneyIn("amount", "Billed"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    // One row per client and currency. A billing reaches its client through
    // the company it is addressed to; one with no client behind it is listed
    // under the company's own name.
    query: ({ tenantId, from, to, clientId, currency }) => ({
      sql: `SELECT u."id" AS "clientId",
                   COALESCE(
                     MAX(NULLIF(u."fullName", '')),
                     MAX(NULLIF(TRIM(u."firstName" || ' ' || u."lastName"), '')),
                     MAX(c."companyName")
                   ) AS "client",
                   MAX(cl."clientType") AS "clientType",
                   b."billingCurrency"::text AS "currency", COUNT(*) AS "invoices",
                   SUM(b."amount") AS "amount",
                   SUM(COALESCE(b."paidAmount", 0)) AS "paid",
                   SUM(b."amount" - COALESCE(b."paidAmount", 0)) AS "outstanding"
            FROM "billings" b
            LEFT JOIN "companies" c ON c."id" = b."companyId"
            LEFT JOIN "users" u ON u."id" = c."userId"
            LEFT JOIN "clients" cl
              ON cl."userId" = u."id" AND cl."deletedAt" IS NULL
             AND cl."tenantId" IS NOT DISTINCT FROM $1
            WHERE ${live("b")} AND ${SALE}
              AND ${between(`b."issueDate"`, 2, 3)}
            AND ${optional(`c."userId"`, 4)}
            AND ${optional(`b."billingCurrency"::text`, 5, "text")}
            GROUP BY u."id",
                     (CASE WHEN u."id" IS NULL THEN c."id" END),
                     b."billingCurrency"
            ORDER BY 2 ASC, 4 ASC`,
      values: [tenantId, from, to, clientId, currency],
    }),
  },
  {
    report: EInventoryReport.SALES_REGISTER,
    group: EReportGroup.SALES,
    title: "Sales register",
    usesFilters: ["dateRange", "clientId", "currency"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("invoiceRef", "Invoice"),
      column.text("title", "Title"),
      column.text("customer", "Customer"),
      column.text("status", "Status"),
      column.text("currency", "Currency"),
      column.moneyIn("amount", "Amount"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    query: ({ tenantId, from, to, clientId, currency }) => ({
      sql: `SELECT b."id" AS "billingId", b."issueDate"::date AS "date",
                   b."invoiceRef", b."title", c."companyName" AS "customer",
                   b."status"::text AS "status", b."billingCurrency"::text AS "currency",
                   b."amount", COALESCE(b."paidAmount", 0) AS "paid",
                   b."amount" - COALESCE(b."paidAmount", 0) AS "outstanding"
            FROM "billings" b
            LEFT JOIN "companies" c ON c."id" = b."companyId"
            WHERE ${live("b")} AND ${SALE}
              AND ${between(`b."issueDate"`, 2, 3)}
            AND ${optional(`c."userId"`, 4)}
            AND ${optional(`b."billingCurrency"::text`, 5, "text")}
            ORDER BY b."issueDate" ASC, b."invoiceRef" ASC`,
      values: [tenantId, from, to, clientId, currency],
    }),
  },
  {
    report: EInventoryReport.SALES_BY_CUSTOMER,
    group: EReportGroup.SALES,
    title: "Sales by customer",
    usesFilters: ["dateRange", "clientId", "currency"],
    needsCost: false,
    columns: [
      column.text("customer", "Customer"),
      column.text("currency", "Currency"),
      column.number("invoices", "Invoices"),
      column.moneyIn("amount", "Sales"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    query: ({ tenantId, from, to, clientId, currency }) => ({
      sql: `SELECT c."id" AS "companyId", c."companyName" AS "customer",
                   b."billingCurrency"::text AS "currency", COUNT(*) AS "invoices",
                   SUM(b."amount") AS "amount",
                   SUM(COALESCE(b."paidAmount", 0)) AS "paid",
                   SUM(b."amount" - COALESCE(b."paidAmount", 0)) AS "outstanding"
            FROM "billings" b
            LEFT JOIN "companies" c ON c."id" = b."companyId"
            WHERE ${live("b")} AND ${SALE}
              AND ${between(`b."issueDate"`, 2, 3)}
            AND ${optional(`c."userId"`, 4)}
            AND ${optional(`b."billingCurrency"::text`, 5, "text")}
            GROUP BY c."id", b."billingCurrency"
            ORDER BY SUM(b."amount") DESC`,
      values: [tenantId, from, to, clientId, currency],
    }),
  },
  {
    report: EInventoryReport.SALES_BY_PRODUCT,
    group: EReportGroup.SALES,
    title: "Sales by product",
    usesFilters: ["dateRange", "categoryId", "productId", "currency"],
    needsCost: false,
    columns: [
      column.text("product", "Product"),
      column.text("sku", "SKU"),
      column.text("category", "Category"),
      column.quantity("quantity", "Quantity sold"),
      column.text("unit", "Unit"),
      column.text("currency", "Currency"),
      column.moneyIn("revenue", "Sales"),
    ],
    query: ({ tenantId, from, to, productId, categoryId, currency }) => ({
      sql: `SELECT p."id" AS "productId", p."name" AS "product", p."sku", pc."name" AS "category",
                   SUM(li."quantity") AS "quantity", p."unit",
                   b."billingCurrency"::text AS "currency",
                   ROUND(SUM(li."quantity" * li."unitPrice"), 2) AS "revenue"
            ${SALE_PRODUCT_LINES}
              AND ${optional(`p."id"`, 4)}
              AND ${optional(`pc."id"`, 5)}
            AND ${optional(`b."billingCurrency"::text`, 6, "text")}
            GROUP BY p."id", b."billingCurrency", pc."name"
            ORDER BY SUM(li."quantity" * li."unitPrice") DESC`,
      values: [tenantId, from, to, productId, categoryId, currency],
    }),
  },
  {
    report: EInventoryReport.SALES_BY_CATEGORY,
    group: EReportGroup.SALES,
    title: "Sales by category",
    usesFilters: ["dateRange", "currency"],
    needsCost: false,
    columns: [
      column.text("category", "Category"),
      column.number("products", "Products"),
      column.quantity("quantity", "Quantity sold"),
      column.text("currency", "Currency"),
      column.moneyIn("revenue", "Sales"),
    ],
    query: ({ tenantId, from, to, currency }) => ({
      sql: `SELECT COALESCE(pc."name", 'Uncategorised') AS "category",
                   COUNT(DISTINCT p."id") AS "products",
                   SUM(li."quantity") AS "quantity",
                   b."billingCurrency"::text AS "currency",
                   ROUND(SUM(li."quantity" * li."unitPrice"), 2) AS "revenue"
            ${SALE_PRODUCT_LINES}
            AND ${optional(`b."billingCurrency"::text`, 4, "text")}
            GROUP BY pc."name", b."billingCurrency"
            ORDER BY SUM(li."quantity" * li."unitPrice") DESC`,
      values: [tenantId, from, to, currency],
    }),
  },
  {
    report: EInventoryReport.RECEIVABLES,
    group: EReportGroup.SALES,
    title: "Receivables — unpaid invoices",
    usesFilters: ["clientId", "currency", "dateRange"],
    needsCost: false,
    columns: [
      column.text("invoiceRef", "Invoice"),
      column.text("customer", "Customer"),
      column.date("date", "Issued"),
      column.date("dueDate", "Due"),
      column.number("daysOverdue", "Days overdue"),
      column.text("currency", "Currency"),
      column.moneyIn("amount", "Amount"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    query: ({ tenantId, clientId, currency, from, to }) => ({
      sql: `SELECT b."id" AS "billingId", b."invoiceRef", c."companyName" AS "customer",
                   b."issueDate"::date AS "date", b."dueDate"::date AS "dueDate",
                   GREATEST(CURRENT_DATE - b."dueDate"::date, 0) AS "daysOverdue",
                   b."billingCurrency"::text AS "currency", b."amount",
                   COALESCE(b."paidAmount", 0) AS "paid",
                   b."amount" - COALESCE(b."paidAmount", 0) AS "outstanding"
            FROM "billings" b
            LEFT JOIN "companies" c ON c."id" = b."companyId"
            WHERE ${live("b")}
              AND b."type" = '${EBillingType.SALE_INVOICE}'
              AND ${billingPaymentSql("b").owing}
              AND b."status" <> '${EBillingStatus.FAILED}'
            AND ${optional(`c."userId"`, 2)}
            AND ${optional(`b."billingCurrency"::text`, 3, "text")}
            AND ${between(`b."issueDate"`, 4, 5)}
            ORDER BY b."dueDate" ASC`,
      values: [tenantId, clientId, currency, from, to],
    }),
  },
  {
    report: EInventoryReport.SALES_RETURNS,
    group: EReportGroup.SALES,
    title: "Sales returns — credit notes",
    usesFilters: ["dateRange", "clientId", "currency"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("invoiceRef", "Credit note"),
      column.text("title", "Title"),
      column.text("customer", "Customer"),
      column.text("status", "Status"),
      column.text("currency", "Currency"),
      column.moneyIn("amount", "Amount"),
    ],
    query: ({ tenantId, from, to, clientId, currency }) => ({
      sql: `SELECT b."id" AS "billingId", b."issueDate"::date AS "date",
                   b."invoiceRef", b."title", c."companyName" AS "customer",
                   b."status"::text AS "status", b."billingCurrency"::text AS "currency",
                   b."amount"
            FROM "billings" b
            LEFT JOIN "companies" c ON c."id" = b."companyId"
            WHERE ${live("b")}
              AND b."type" = '${EBillingType.CREDIT_NOTE}'
              AND b."status" <> '${EBillingStatus.CANCELLED}'
              AND ${between(`b."issueDate"`, 2, 3)}
            AND ${optional(`c."userId"`, 4)}
            AND ${optional(`b."billingCurrency"::text`, 5, "text")}
            ORDER BY b."issueDate" ASC`,
      values: [tenantId, from, to, clientId, currency],
    }),
  },
  {
    report: EInventoryReport.OUTPUT_TAX_REGISTER,
    group: EReportGroup.SALES,
    title: "Output tax register",
    usesFilters: ["dateRange", "clientId"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("invoiceRef", "Invoice"),
      column.text("docType", "Type"),
      column.text("customer", "Customer"),
      column.text("ntn", "NTN"),
      column.text("strn", "STRN"),
      column.money("taxableValue", "Taxable value"),
      column.money("exemptValue", "Non-taxable value"),
      column.money("salesTax", "Sales tax"),
      column.money("furtherTax", "Further tax"),
      column.money("extraTax", "Extra tax"),
      column.money("fed", "FED"),
      column.money("salesTaxWithheld", "ST withheld"),
    ],
    // Tax is filed in the base currency, so an invoice in another one is put
    // into it at its own rate (and left blank where it has none). The sums
    // are the invoice's own: every rate on the taxable lines, FED in place of
    // sales tax where it is set, and the withholding off whichever applied.
    // A credit note comes off, so it is listed with its figures negative.
    query: ({ tenantId, from, to, clientId }) => ({
      sql: `WITH picked AS (
              SELECT b."id"
              FROM "billings" b
              WHERE ${live("b")}
                AND b."type" IN ('${EBillingType.SALE_INVOICE}', '${EBillingType.DEBIT_NOTE}', '${EBillingType.CREDIT_NOTE}')
                AND b."status" NOT IN ('${EBillingStatus.CANCELLED}', '${EBillingStatus.REFUNDED}')
                AND ${between(`b."issueDate"`, 2, 3)}
            ),
            -- Only the lines of those invoices — never the whole table.
            lines AS (
              SELECT li."billingId",
                     COALESCE(SUM(li."quantity" * li."unitPrice"), 0) AS "subtotal",
                     COALESCE(SUM(li."quantity" * li."unitPrice")
                       FILTER (WHERE li."isTaxable"), 0) AS "taxable"
              FROM "billing_line_items" li
              JOIN picked p ON p."id" = li."billingId"
              WHERE li."deletedAt" IS NULL
              GROUP BY li."billingId"
            ),
            docs AS (
              SELECT b.*, c."companyName" AS "customer", c."ntn", c."strn",
                     c."userId" AS "clientUserId",
                     COALESCE(l."subtotal", 0) AS "subtotal",
                     COALESCE(l."taxable", 0) AS "taxable",
                     (CASE WHEN b."type" = '${EBillingType.CREDIT_NOTE}' THEN -1 ELSE 1 END)
                       * (CASE WHEN b."billingCurrency"::text = '${BASE_CURRENCY}'
                            THEN 1 ELSE b."conversionRate" END) AS "factor",
                     COALESCE(b."fedPayable", 0) > 0 AS "usesFed"
              FROM "billings" b
              JOIN picked p ON p."id" = b."id"
              LEFT JOIN "companies" c ON c."id" = b."companyId"
              LEFT JOIN lines l ON l."billingId" = b."id"
            )
            SELECT d."id" AS "billingId", d."issueDate"::date AS "date",
                   d."invoiceRef", d."type"::text AS "docType",
                   d."customer", d."ntn", d."strn",
                   d."factor" * d."taxable" AS "taxableValue",
                   d."factor" * (d."subtotal" - d."taxable") AS "exemptValue",
                   d."factor" * (CASE WHEN d."usesFed" THEN 0
                     ELSE d."taxable" * COALESCE(d."taxRate", 0) / 100 END) AS "salesTax",
                   d."factor" * d."taxable" * COALESCE(d."furtherTax", 0) / 100 AS "furtherTax",
                   d."factor" * d."taxable" * COALESCE(d."extraTax", 0) / 100 AS "extraTax",
                   d."factor" * (CASE WHEN d."usesFed"
                     THEN d."taxable" * d."fedPayable" / 100 ELSE 0 END) AS "fed",
                   d."factor" * d."taxable"
                     * (CASE WHEN d."usesFed" THEN d."fedPayable"
                          ELSE COALESCE(d."taxRate", 0) END) / 100
                     * COALESCE(d."stWithheldAtSource", 0) / 100 AS "salesTaxWithheld"
            FROM docs d
            WHERE ${optional(`d."clientUserId"`, 4)}
            ORDER BY d."issueDate" ASC, d."invoiceRef" ASC`,
      values: [tenantId, from, to, clientId],
    }),
  },
  {
    report: EInventoryReport.RECEIPTS_REGISTER,
    group: EReportGroup.SALES,
    title: "Receipts register",
    usesFilters: ["dateRange", "clientId", "currency"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("documentNo", "Receipt"),
      column.text("customer", "Customer"),
      column.text("method", "Method"),
      column.text("reference", "Reference"),
      column.text("currency", "Currency"),
      column.moneyIn("amount", "Received"),
      column.moneyIn("withheld", "Tax withheld"),
      column.moneyIn("allocated", "Set against invoices"),
      column.moneyIn("advance", "Advance"),
    ],
    query: ({ tenantId, from, to, clientId, currency }) => ({
      sql: `SELECT r."id" AS "clientReceiptId", r."receiptDate"::date AS "date",
                   r."documentNo", c."companyName" AS "customer", r."method",
                   COALESCE(r."chequeNo", r."reference") AS "reference",
                   r."currency", r."amount",
                   r."withholdingTaxAmount" AS "withheld",
                   r."allocatedAmount" AS "allocated",
                   r."unallocatedAmount" AS "advance"
            FROM "client_receipts" r
            LEFT JOIN "companies" c ON c."id" = r."companyId"
            WHERE ${live("r")}
              AND r."status" = '${EClientReceiptStatus.POSTED}'
              AND ${between(`r."receiptDate"`, 2, 3)}
            AND ${optional(`c."userId"`, 4)}
            AND ${optional(`r."currency"`, 5, "text")}
            ORDER BY r."receiptDate" ASC, r."documentNo" ASC`,
      values: [tenantId, from, to, clientId, currency],
    }),
  },
];

const STAFF_NAME = `COALESCE(NULLIF(u."fullName", ''), TRIM(u."firstName" || ' ' || u."lastName"))`;

/**
 * Staff and their pay. A staff member is paid in their own currency, so every
 * amount carries it and nothing is added across two.
 */
const STAFF_REPORTS: TReportDefinition[] = [
  {
    report: EInventoryReport.STAFF_PAYROLL,
    group: EReportGroup.STAFF,
    title: "All staff — paid, by currency",
    usesFilters: ["dateRange", "staffId", "currency"],
    needsCost: false,
    columns: [
      column.text("staff", "Staff member"),
      column.text("payType", "Pay type"),
      column.text("currency", "Currency"),
      { ...column.moneyIn("salary", "Salary / rate"), total: false },
      column.number("payments", "Payments"),
      column.number("hours", "Hours"),
      column.moneyIn("paid", "Paid"),
    ],
    query: ({ tenantId, from, to, staffId, currency }) => ({
      sql: `SELECT s."id" AS "staffId", ${STAFF_NAME} AS "staff",
                   s."payType"::text AS "payType", s."currency", s."salary",
                   COUNT(sp."id") AS "payments",
                   COALESCE(SUM(sp."hours"), 0) AS "hours",
                   COALESCE(SUM(sp."amount"), 0) AS "paid"
            FROM "staff" s
            LEFT JOIN "users" u ON u."id" = s."userId"
            LEFT JOIN "staff_payments" sp
              ON sp."staffId" = s."id" AND sp."deletedAt" IS NULL
             AND ($2::timestamptz IS NULL OR sp."paymentDate" >= $2::date)
             AND ($3::timestamptz IS NULL OR sp."paymentDate" <= $3::date)
            WHERE ${live("s")}
            AND ${optional(`s."id"`, 4)}
            AND ${optional(`s."currency"`, 5, "text")}
            GROUP BY s."id", u."id"
            ORDER BY COALESCE(SUM(sp."amount"), 0) DESC, ${STAFF_NAME} ASC`,
      values: [tenantId, from, to, staffId, currency],
    }),
  },
  {
    report: EInventoryReport.STAFF_DIRECTORY,
    group: EReportGroup.STAFF,
    title: "Staff directory",
    usesFilters: ["staffId", "currency"],
    needsCost: false,
    columns: [
      column.text("staff", "Staff member"),
      column.text("email", "Email"),
      column.text("specialization", "Specialization"),
      column.number("experience", "Experience (years)"),
      column.text("payType", "Pay type"),
      column.text("currency", "Currency"),
      { ...column.moneyIn("salary", "Salary / rate"), total: false },
      column.text("portalAccess", "Portal access"),
    ],
    query: ({ tenantId, staffId, currency }) => ({
      sql: `SELECT s."id" AS "staffId", ${STAFF_NAME} AS "staff", u."email",
                   s."specialization", s."experience", s."payType"::text AS "payType",
                   s."currency", s."salary",
                   CASE WHEN s."portalAccess" THEN 'Yes' ELSE 'No' END AS "portalAccess"
            FROM "staff" s
            LEFT JOIN "users" u ON u."id" = s."userId"
            WHERE ${live("s")}
            AND ${optional(`s."id"`, 2)}
            AND ${optional(`s."currency"`, 3, "text")}
            ORDER BY ${STAFF_NAME} ASC`,
      values: [tenantId, staffId, currency],
    }),
  },
  {
    report: EInventoryReport.STAFF_PAYMENTS,
    group: EReportGroup.STAFF,
    title: "Staff payments",
    usesFilters: ["dateRange", "staffId", "currency"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("staff", "Staff member"),
      column.text("payType", "Pay type"),
      column.number("hours", "Hours"),
      column.text("currency", "Currency"),
      column.moneyIn("total", "Due"),
      column.moneyIn("paid", "Paid"),
      column.text("notes", "Notes"),
    ],
    query: ({ tenantId, from, to, staffId, currency }) => ({
      sql: `SELECT sp."id" AS "paymentId", sp."paymentDate" AS "date",
                   ${STAFF_NAME} AS "staff",
                   COALESCE(sp."payType", s."payType"::text) AS "payType",
                   sp."hours", s."currency", sp."totalAmount" AS "total",
                   sp."amount" AS "paid", sp."notes"
            FROM "staff_payments" sp
            JOIN "staff" s ON s."id" = sp."staffId"
            LEFT JOIN "users" u ON u."id" = s."userId"
            WHERE ${live("sp")}
              AND ($2::timestamptz IS NULL OR sp."paymentDate" >= $2::date)
              AND ($3::timestamptz IS NULL OR sp."paymentDate" <= $3::date)
            AND ${optional(`s."id"`, 4)}
            AND ${optional(`s."currency"`, 5, "text")}
            ORDER BY sp."paymentDate" ASC`,
      values: [tenantId, from, to, staffId, currency],
    }),
  },
];

const INVENTORY_REPORTS: TReportDefinition[] = [
  {
    report: EInventoryReport.SUPPLIERS_SUMMARY,
    group: EReportGroup.INVENTORY,
    title: "All suppliers — bought, paid and owed",
    usesFilters: ["dateRange", "supplierId", "currency"],
    needsCost: false,
    columns: [
      column.text("supplier", "Supplier"),
      column.text("currency", "Currency"),
      column.number("invoices", "Invoices"),
      column.moneyIn("purchased", "Purchased"),
      column.moneyIn("returned", "Returned"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    // One row per supplier and currency: what was invoiced, sent back and
    // paid (with the tax withheld) in the range, and what those invoices
    // still owe. A supplier only paid in the range still gets its row.
    query: ({ tenantId, from, to, supplierId, currency }) => ({
      sql: `WITH bought AS (
              SELECT pu."supplierId", pu."currency", COUNT(*) AS "invoices",
                     SUM(pu."totalAmount") AS "purchased",
                     SUM(pu."totalAmount" - pu."paidAmount") AS "outstanding"
              FROM "purchases" pu
              WHERE ${live("pu")} AND pu."status" = '${EPurchaseStatus.POSTED}'
                AND ${between(`pu."purchaseDate"`, 2, 3)}
              GROUP BY pu."supplierId", pu."currency"
            ),
            sent_back AS (
              SELECT pr."supplierId", pr."currency", SUM(pr."totalAmount") AS "returned"
              FROM "purchase_returns" pr
              WHERE ${live("pr")} AND pr."status" = '${EPurchaseReturnStatus.POSTED}'
                AND ${between(`pr."returnDate"`, 2, 3)}
              GROUP BY pr."supplierId", pr."currency"
            ),
            settled AS (
              SELECT sp."supplierId", sp."currency",
                     SUM(sp."amount" + sp."withholdingTaxAmount") AS "paid"
              FROM "supplier_payments" sp
              WHERE ${live("sp")} AND sp."status" = '${ESupplierPaymentStatus.POSTED}'
                AND ${between(`sp."paymentDate"`, 2, 3)}
              GROUP BY sp."supplierId", sp."currency"
            ),
            pairs AS (
              SELECT "supplierId", "currency" FROM bought
              UNION SELECT "supplierId", "currency" FROM sent_back
              UNION SELECT "supplierId", "currency" FROM settled
            )
            SELECT s."id" AS "supplierId", s."name" AS "supplier", k."currency",
                   COALESCE(b."invoices", 0) AS "invoices",
                   COALESCE(b."purchased", 0) AS "purchased",
                   COALESCE(r."returned", 0) AS "returned",
                   COALESCE(p."paid", 0) AS "paid",
                   COALESCE(b."outstanding", 0) AS "outstanding"
            FROM pairs k
            JOIN "suppliers" s ON s."id" = k."supplierId"
            LEFT JOIN bought b
              ON b."supplierId" = k."supplierId" AND b."currency" = k."currency"
            LEFT JOIN sent_back r
              ON r."supplierId" = k."supplierId" AND r."currency" = k."currency"
            LEFT JOIN settled p
              ON p."supplierId" = k."supplierId" AND p."currency" = k."currency"
            WHERE ${optional(`s."id"`, 4)}
            AND ${optional(`k."currency"`, 5, "text")}
            ORDER BY s."name" ASC, k."currency" ASC`,
      values: [tenantId, from, to, supplierId, currency],
    }),
  },
  {
    report: EInventoryReport.STOCK_VALUATION,
    group: EReportGroup.INVENTORY,
    title: "Stock valuation",
    usesFilters: ["productId"],
    needsCost: true,
    columns: [
      column.text("product", "Product"),
      column.text("sku", "SKU"),
      column.text("category", "Category"),
      column.text("warehouse", "Warehouse"),
      column.quantity("quantity", "Quantity"),
      column.text("unit", "Unit"),
      column.cost("unitCost", "Average cost", false),
      column.cost("value", "Value"),
    ],
    query: ({ tenantId, warehouseId, productId }) => ({
      sql: `SELECT p."id" AS "productId", p."name" AS "product", p."sku", pc."name" AS "category",
                   w."name" AS "warehouse", SUM(sb."quantity") AS "quantity",
                   p."unit", p."averageCost" AS "unitCost",
                   ROUND(SUM(sb."quantity") * p."averageCost", 2) AS "value"
            FROM "stock_balances" sb
            JOIN "products" p ON p."id" = sb."productId"
            LEFT JOIN "product_categories" pc ON pc."id" = p."categoryId"
            JOIN "warehouses" w ON w."id" = sb."warehouseId"
            WHERE ${live("sb")} AND p."deletedAt" IS NULL
              AND ${optional(`sb."warehouseId"`, 2)}
              AND ${optional(`p."id"`, 3)}
            GROUP BY p."id", w."id", pc."name"
            HAVING SUM(sb."quantity") <> 0
            ORDER BY p."name" ASC, w."name" ASC`,
      values: [tenantId, warehouseId, productId],
    }),
  },
  {
    report: EInventoryReport.REORDER,
    group: EReportGroup.INVENTORY,
    title: "Low stock and reorder suggestions",
    usesFilters: ["supplierId"],
    needsCost: false,
    columns: [
      column.text("supplier", "Supplier"),
      column.text("product", "Product"),
      column.text("sku", "SKU"),
      column.text("category", "Category"),
      column.quantity("onHand", "On hand"),
      column.quantity("reorderLevel", "Reorder level"),
      column.quantity("suggestedQty", "Suggested order"),
      column.text("unit", "Unit"),
      column.cost("lastRate", "Last rate", false),
      column.cost("estimatedCost", "Estimated cost"),
    ],
    // The supplier a product comes from: the one marked default for it, else
    // whoever it was last bought from. A product nobody is linked to still
    // shows, under no supplier.
    query: ({ tenantId, supplierId }) => ({
      sql: `SELECT p."id" AS "productId", s."id" AS "supplierId",
                   s."name" AS "supplier", p."name" AS "product", p."sku",
                   pc."name" AS "category",
                   p."quantityOnHand" AS "onHand", p."reorderLevel",
                   q."suggestedQty", p."unit",
                   COALESCE(d."lastPurchaseRate", p."lastPurchaseRate", p."costPrice") AS "lastRate",
                   ROUND(q."suggestedQty"
                     * COALESCE(d."lastPurchaseRate", p."lastPurchaseRate", p."costPrice", 0), 2)
                     AS "estimatedCost"
            FROM "products" p
            LEFT JOIN "product_categories" pc ON pc."id" = p."categoryId"
            LEFT JOIN LATERAL (
              SELECT sp."supplierId", sp."lastPurchaseRate"
              FROM "supplier_products" sp
              JOIN "suppliers" ss ON ss."id" = sp."supplierId" AND ss."deletedAt" IS NULL
              WHERE sp."productId" = p."id" AND sp."deletedAt" IS NULL
              ORDER BY sp."isDefault" DESC, sp."lastPurchaseDate" DESC NULLS LAST
              LIMIT 1
            ) d ON TRUE
            LEFT JOIN "suppliers" s ON s."id" = d."supplierId"
            CROSS JOIN LATERAL (
              SELECT GREATEST(
                COALESCE(
                  p."reorderQty",
                  COALESCE(p."maxStock", p."reorderLevel" * 2) - p."quantityOnHand"
                ), 0) AS "suggestedQty"
            ) q
            WHERE ${live("p")} AND p."isActive" AND p."trackInventory"
              AND p."reorderLevel" IS NOT NULL
              AND p."quantityOnHand" <= p."reorderLevel"
              AND ${optional(`s."id"`, 2)}
            ORDER BY s."name" ASC NULLS LAST, p."name" ASC`,
      values: [tenantId, supplierId],
    }),
  },
  {
    report: EInventoryReport.EXPIRY,
    group: EReportGroup.INVENTORY,
    title: "Near-expiry and expired stock",
    usesFilters: ["productId", "days"],
    needsCost: false,
    columns: [
      column.text("product", "Product"),
      column.text("category", "Category"),
      column.text("batchNo", "Batch"),
      column.text("warehouse", "Warehouse"),
      column.date("expiryDate", "Expires"),
      column.number("daysLeft", "Days left"),
      column.quantity("quantity", "Quantity"),
      column.text("unit", "Unit"),
      column.cost("value", "Value"),
    ],
    query: ({ tenantId, warehouseId, productId, days }) => ({
      sql: `SELECT p."id" AS "productId", p."name" AS "product",
                   pc."name" AS "category", b."batchNo",
                   w."name" AS "warehouse", b."expiryDate",
                   (b."expiryDate" - CURRENT_DATE) AS "daysLeft",
                   SUM(sb."quantity") AS "quantity", p."unit",
                   ROUND(SUM(sb."quantity") * p."averageCost", 2) AS "value"
            FROM "stock_balances" sb
            JOIN "batches" b ON b."id" = sb."batchId"
            JOIN "products" p ON p."id" = sb."productId"
            LEFT JOIN "product_categories" pc ON pc."id" = p."categoryId"
            JOIN "warehouses" w ON w."id" = sb."warehouseId"
            WHERE ${live("sb")} AND sb."quantity" > 0
              AND b."expiryDate" IS NOT NULL
              AND b."expiryDate" <= CURRENT_DATE + $4::int
              AND ${optional(`sb."warehouseId"`, 2)}
              AND ${optional(`p."id"`, 3)}
            GROUP BY p."id", b."id", w."id", pc."name"
            ORDER BY b."expiryDate" ASC, p."name" ASC`,
      values: [tenantId, warehouseId, productId, days ?? DEFAULT_EXPIRY_DAYS],
    }),
  },
  {
    report: EInventoryReport.DEAD_STOCK,
    group: EReportGroup.INVENTORY,
    title: "Slow-moving and dead stock",
    usesFilters: ["days"],
    needsCost: false,
    columns: [
      column.text("product", "Product"),
      column.text("sku", "SKU"),
      column.text("category", "Category"),
      column.quantity("onHand", "On hand"),
      column.text("unit", "Unit"),
      column.date("lastSoldOn", "Last sold"),
      column.date("lastReceivedOn", "Last received"),
      column.cost("value", "Value"),
    ],
    // On the shelf, and not one sale in the window. Stock that only arrived
    // inside the window has not had its chance yet, so it is left out.
    query: ({ tenantId, days }) => ({
      sql: `SELECT p."id" AS "productId", p."name" AS "product", p."sku", pc."name" AS "category",
                   p."quantityOnHand" AS "onHand", p."unit",
                   m."lastSoldOn", m."lastReceivedOn",
                   ROUND(p."quantityOnHand" * p."averageCost", 2) AS "value"
            FROM "products" p
            LEFT JOIN "product_categories" pc ON pc."id" = p."categoryId"
            LEFT JOIN LATERAL (
              SELECT MAX(im."occurredAt") FILTER (
                       WHERE im."type" = '${EInventoryMovementType.SALE_OUT}'
                     )::date AS "lastSoldOn",
                     MAX(im."occurredAt") FILTER (WHERE im."qtyIn" > 0)::date AS "lastReceivedOn",
                     MIN(im."occurredAt") FILTER (WHERE im."qtyIn" > 0)::date AS "firstReceivedOn"
              FROM "inventory_movements" im
              WHERE im."productId" = p."id"
            ) m ON TRUE
            WHERE ${live("p")} AND p."trackInventory" AND p."quantityOnHand" > 0
              AND m."firstReceivedOn" < CURRENT_DATE - $2::int
              AND (m."lastSoldOn" IS NULL OR m."lastSoldOn" < CURRENT_DATE - $2::int)
            ORDER BY m."lastSoldOn" ASC NULLS FIRST, p."name" ASC`,
      values: [tenantId, days ?? DEFAULT_DEAD_STOCK_DAYS],
    }),
  },
  {
    report: EInventoryReport.PURCHASE_REGISTER,
    group: EReportGroup.INVENTORY,
    title: "Purchase register",
    usesFilters: ["dateRange", "supplierId", "currency"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("documentNo", "Number"),
      column.text("supplier", "Supplier"),
      column.text("supplierInvoiceNo", "Supplier invoice"),
      column.text("currency", "Currency"),
      column.moneyIn("subtotal", "Value excl. tax"),
      column.moneyIn("salesTax", "Sales tax"),
      column.moneyIn("furtherTax", "Further tax"),
      column.moneyIn("total", "Total"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    query: ({ tenantId, from, to, supplierId, currency }) => ({
      sql: `SELECT pu."id" AS "purchaseId", pu."purchaseDate"::date AS "date",
                   pu."documentNo", s."name" AS "supplier", pu."supplierInvoiceNo",
                   pu."currency", pu."subtotal", pu."salesTaxAmount" AS "salesTax",
                   pu."furtherTaxAmount" AS "furtherTax", pu."totalAmount" AS "total",
                   pu."paidAmount" AS "paid",
                   pu."totalAmount" - pu."paidAmount" AS "outstanding"
            FROM "purchases" pu
            LEFT JOIN "suppliers" s ON s."id" = pu."supplierId"
            WHERE ${live("pu")} AND pu."status" = '${EPurchaseStatus.POSTED}'
              AND ${between(`pu."purchaseDate"`, 2, 3)}
              AND ${optional(`pu."supplierId"`, 4)}
            AND ${optional(`pu."currency"`, 5, "text")}
            ORDER BY pu."purchaseDate" ASC, pu."documentNo" ASC`,
      values: [tenantId, from, to, supplierId, currency],
    }),
  },
  {
    report: EInventoryReport.SUPPLIER_PURCHASES,
    group: EReportGroup.INVENTORY,
    title: "Supplier-wise purchases",
    usesFilters: ["dateRange", "supplierId", "currency"],
    needsCost: false,
    columns: [
      column.text("supplier", "Supplier"),
      column.text("currency", "Currency"),
      column.number("invoices", "Invoices"),
      column.moneyIn("purchased", "Purchased"),
      column.moneyIn("returned", "Returned"),
      column.moneyIn("net", "Net purchases"),
      column.moneyIn("paid", "Paid"),
      column.moneyIn("outstanding", "Outstanding"),
    ],
    // One row per supplier and currency — never a sum across currencies.
    query: ({ tenantId, from, to, supplierId, currency }) => ({
      sql: `WITH bought AS (
              SELECT pu."supplierId", pu."currency", COUNT(*) AS "invoices",
                     SUM(pu."totalAmount") AS "purchased",
                     SUM(pu."paidAmount") AS "paid"
              FROM "purchases" pu
              WHERE ${live("pu")} AND pu."status" = '${EPurchaseStatus.POSTED}'
                AND ${between(`pu."purchaseDate"`, 2, 3)}
              GROUP BY pu."supplierId", pu."currency"
            ),
            sent_back AS (
              SELECT pr."supplierId", pr."currency", SUM(pr."totalAmount") AS "returned"
              FROM "purchase_returns" pr
              WHERE ${live("pr")} AND pr."status" = '${EPurchaseReturnStatus.POSTED}'
                AND ${between(`pr."returnDate"`, 2, 3)}
              GROUP BY pr."supplierId", pr."currency"
            )
            SELECT s."id" AS "supplierId", s."name" AS "supplier", b."currency",
                   b."invoices", b."purchased",
                   COALESCE(r."returned", 0) AS "returned",
                   b."purchased" - COALESCE(r."returned", 0) AS "net",
                   b."paid", b."purchased" - b."paid" AS "outstanding"
            FROM bought b
            JOIN "suppliers" s ON s."id" = b."supplierId"
            LEFT JOIN sent_back r
              ON r."supplierId" = b."supplierId" AND r."currency" = b."currency"
            WHERE ${optional(`s."id"`, 4)}
            AND ${optional(`b."currency"`, 5, "text")}
            ORDER BY b."purchased" DESC`,
      values: [tenantId, from, to, supplierId, currency],
    }),
  },
  {
    report: EInventoryReport.RATE_HISTORY,
    group: EReportGroup.INVENTORY,
    title: "Product rate history",
    usesFilters: ["dateRange", "productId", "supplierId", "currency"],
    needsCost: false,
    columns: [
      column.date("date", "Date"),
      column.text("documentNo", "Invoice"),
      column.text("supplier", "Supplier"),
      column.text("product", "Product"),
      column.text("category", "Category"),
      column.quantity("quantity", "Quantity"),
      column.text("unit", "Unit"),
      column.text("currency", "Currency"),
      { ...column.moneyIn("unitCost", "Rate"), total: false },
      column.number("discountPercent", "Discount %"),
      { ...column.moneyIn("netRate", "Net rate"), total: false },
    ],
    query: ({ tenantId, from, to, productId, supplierId, currency }) => ({
      sql: `SELECT pu."id" AS "purchaseId", pu."purchaseDate"::date AS "date",
                   pu."documentNo", s."name" AS "supplier", p."name" AS "product",
                   pc."name" AS "category",
                   i."quantity", COALESCE(i."unit", p."unit") AS "unit",
                   pu."currency", i."unitCost", i."discountPercent",
                   ROUND(i."lineSubtotal" / NULLIF(i."quantity", 0), 4) AS "netRate"
            FROM "purchase_items" i
            JOIN "purchases" pu ON pu."id" = i."purchaseId"
            JOIN "products" p ON p."id" = i."productId"
            LEFT JOIN "product_categories" pc ON pc."id" = p."categoryId"
            LEFT JOIN "suppliers" s ON s."id" = pu."supplierId"
            WHERE ${live("pu")} AND i."deletedAt" IS NULL
              AND pu."status" = '${EPurchaseStatus.POSTED}'
              AND ${between(`pu."purchaseDate"`, 2, 3)}
              AND ${optional(`i."productId"`, 4)}
              AND ${optional(`pu."supplierId"`, 5)}
            AND ${optional(`pu."currency"`, 6, "text")}
            ORDER BY p."name" ASC, pu."purchaseDate" DESC`,
      values: [tenantId, from, to, productId, supplierId, currency],
    }),
  },
  {
    report: EInventoryReport.GROSS_PROFIT_BY_PRODUCT,
    group: EReportGroup.INVENTORY,
    title: "Gross profit by product",
    usesFilters: ["dateRange", "productId"],
    needsCost: true,
    columns: [
      column.text("product", "Product"),
      column.text("category", "Category"),
      column.quantity("quantity", "Quantity sold"),
      column.money("revenue", "Revenue"),
      column.cost("cost", "Cost of goods sold"),
      column.cost("profit", "Gross profit"),
      column.number("marginPercent", "Margin %"),
    ],
    query: ({ tenantId, from, to, productId }) => ({
      sql: `SELECT p."id" AS "productId", p."name" AS "product", pc."name" AS "category",
                   SUM(li."quantity") AS "quantity",
                   ROUND(SUM(li."quantity" * li."unitPrice"), 2) AS "revenue",
                   ROUND(SUM(li."costAmount"), 2) AS "cost",
                   ROUND(SUM(li."quantity" * li."unitPrice") - SUM(li."costAmount"), 2) AS "profit",
                   ${margin} AS "marginPercent"
            ${COSTED_SALE_LINES}
              AND ${optional(`p."id"`, 4)}
            GROUP BY p."id", pc."name"
            ORDER BY SUM(li."quantity" * li."unitPrice") - SUM(li."costAmount") DESC`,
      values: [tenantId, from, to, productId],
    }),
  },
  {
    report: EInventoryReport.GROSS_PROFIT_BY_INVOICE,
    group: EReportGroup.INVENTORY,
    title: "Gross profit by invoice",
    usesFilters: ["dateRange"],
    needsCost: true,
    columns: [
      column.date("date", "Date"),
      column.text("invoiceRef", "Invoice"),
      column.text("title", "Title"),
      column.money("revenue", "Revenue"),
      column.cost("cost", "Cost of goods sold"),
      column.cost("profit", "Gross profit"),
      column.number("marginPercent", "Margin %"),
    ],
    query: ({ tenantId, from, to }) => ({
      sql: `SELECT b."id" AS "billingId", b."issueDate"::date AS "date",
                   b."invoiceRef", b."title",
                   ROUND(SUM(li."quantity" * li."unitPrice"), 2) AS "revenue",
                   ROUND(SUM(li."costAmount"), 2) AS "cost",
                   ROUND(SUM(li."quantity" * li."unitPrice") - SUM(li."costAmount"), 2) AS "profit",
                   ${margin} AS "marginPercent"
            ${COSTED_SALE_LINES}
            GROUP BY b."id"
            ORDER BY b."issueDate" ASC`,
      values: [tenantId, from, to],
    }),
  },
];

export const REPORTS: TReportDefinition[] = [
  ...SALES_REPORTS,
  ...STAFF_REPORTS,
  ...INVENTORY_REPORTS,
];

export const REPORT_BY_KEY = new Map(
  REPORTS.map((definition) => [definition.report, definition]),
);
