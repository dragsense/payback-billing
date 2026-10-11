import { Injectable } from "@nestjs/common";
import {
  EGoodsReceiptStatus,
  EPurchaseOrderStatus,
  EStockAdjustmentStatus,
  EStockCountStatus,
  EStockTransferStatus,
  EBillingStatus,
  EBillingType,
  EInventoryMovementType,
  EOpeningStockStatus,
  EPurchaseStatus,
  ESubscriptionBillingCurrency,
  ESupplierPaymentStatus,
  ESupplierStatus,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { InventorySettingsService } from "../../inventory-settings";

type TInsights = NonNullable<IBusinessDashboardStats["insights"]>;
type TInventory = NonNullable<TInsights["inventory"]>;

export type TInsightsInput = {
  tenantId: string;
  currency: ESubscriptionBillingCurrency;
  start: Date;
  end: Date;
  /** `products:view_cost` — without it no cost or profit figure is worked out. */
  canViewCost: boolean;
};

/** A stock item that has not sold for this long is dead stock. */
const DEAD_STOCK_DAYS = 90;
/** An ATL check older than this is due again. */
const ATL_CHECK_DAYS = 30;
const TOP_ROWS = 5;

/**
 * Costs are kept in rupees, so a profit is only worked out against rupee
 * invoices — a margin across two currencies would be a made-up number.
 */
const COST_CURRENCY = ESubscriptionBillingCurrency.PKR;

const num = (value: unknown): number => Number(value ?? 0) || 0;

/** Product lines of the sales invoices in range that still stand. */
const SALE_LINES = `
  FROM "billing_line_items" li
  JOIN "billings" b ON b."id" = li."billingId"
  JOIN "products" p ON p."id" = li."productId"
  WHERE b."tenantId" = $1
    AND b."deletedAt" IS NULL
    AND li."deletedAt" IS NULL
    AND b."billingCurrency" = $2
    AND b."createdAt" BETWEEN $3 AND $4
    AND b."type" = '${EBillingType.SALE_INVOICE}'
    AND b."status" NOT IN ('${EBillingStatus.CANCELLED}', '${EBillingStatus.REFUNDED}')`;

/**
 * The dashboard's figures beyond billing: who and what sold, and — once the business keeps stock — what is
 * on the shelves, what is at risk and what the sales earned.
 *
 * Everything is one aggregate per figure, straight in SQL: a dashboard reads
 * totals, never rows.
 */
@Injectable()
export class BusinessInsightsService {
  constructor(
    private readonly entityService: EntityService,
    private readonly inventorySettings: InventorySettingsService,
  ) {}

  async get(input: TInsightsInput): Promise<TInsights> {
    const settings = await this.inventorySettings.get();
    const showProfit =
      input.canViewCost &&
      settings.inventoryEnabled &&
      input.currency === COST_CURRENCY;

    const [
      salesReturns,
      topCustomers,
      topProducts,
      salesByCategory,
      profit,
      inventory,
      payables,
    ] = await Promise.all([
      this.salesReturns(input),
      this.topCustomers(input),
      this.topProducts(input, showProfit),
      this.salesByCategory(input),
      showProfit ? this.profit(input) : null,
      settings.inventoryEnabled
        ? this.inventory(input, settings.batchTracking)
        : null,
      settings.inventoryEnabled ? this.payables(input) : null,
    ]);

    return {
      salesReturns,
      topCustomers,
      topProducts,
      salesByCategory,
      inventory,
      payables,
      profit,
    };
  }

  private rows<T>(sql: string, params: unknown[]): Promise<T[]> {
    return this.entityService.getManager(BillingEntity).query(sql, params);
  }

  private async row<T>(sql: string, params: unknown[]): Promise<T | undefined> {
    return (await this.rows<T>(sql, params))[0];
  }

  private rangeParams(input: TInsightsInput): unknown[] {
    return [input.tenantId, input.currency, input.start, input.end];
  }

  private async salesReturns(
    input: TInsightsInput,
  ): Promise<TInsights["salesReturns"]> {
    const row = await this.row<{ amount: string; count: string }>(
      `SELECT COALESCE(SUM(b."amount"), 0) AS "amount", COUNT(*) AS "count"
       FROM "billings" b
       WHERE b."tenantId" = $1
         AND b."deletedAt" IS NULL
         AND b."billingCurrency" = $2
         AND b."createdAt" BETWEEN $3 AND $4
         AND b."type" = '${EBillingType.CREDIT_NOTE}'`,
      this.rangeParams(input),
    );
    return { amount: num(row?.amount), count: num(row?.count) };
  }

  private async topCustomers(
    input: TInsightsInput,
  ): Promise<TInsights["topCustomers"]> {
    const rows = await this.rows<{
      companyId: string | null;
      name: string | null;
      amount: string;
      count: string;
    }>(
      `SELECT b."companyId" AS "companyId", c."companyName" AS "name",
              SUM(b."amount") AS "amount", COUNT(*) AS "count"
       FROM "billings" b
       LEFT JOIN "companies" c ON c."id" = b."companyId"
       WHERE b."tenantId" = $1
         AND b."deletedAt" IS NULL
         AND b."billingCurrency" = $2
         AND b."createdAt" BETWEEN $3 AND $4
         AND b."type" = '${EBillingType.SALE_INVOICE}'
         AND b."status" NOT IN ('${EBillingStatus.CANCELLED}', '${EBillingStatus.REFUNDED}')
         AND b."companyId" IS NOT NULL
       GROUP BY b."companyId", c."companyName"
       ORDER BY SUM(b."amount") DESC
       LIMIT ${TOP_ROWS}`,
      this.rangeParams(input),
    );
    return rows.map((row) => ({
      companyId: row.companyId,
      name: row.name ?? "—",
      amount: num(row.amount),
      count: num(row.count),
    }));
  }

  private async topProducts(
    input: TInsightsInput,
    withProfit: boolean,
  ): Promise<TInsights["topProducts"]> {
    const rows = await this.rows<{
      productId: string;
      name: string;
      category: string | null;
      quantity: string;
      revenue: string;
      costedRevenue: string;
      cost: string | null;
    }>(
      `SELECT li."productId" AS "productId", p."name" AS "name",
              p."category" AS "category",
              SUM(li."quantity") AS "quantity",
              SUM(li."quantity" * li."unitPrice") AS "revenue",
              -- Profit is over the lines that carry a cost, never the rest.
              COALESCE(SUM(li."quantity" * li."unitPrice")
                FILTER (WHERE li."costAmount" IS NOT NULL), 0) AS "costedRevenue",
              SUM(li."costAmount") AS "cost"
       ${SALE_LINES}
       GROUP BY li."productId", p."name", p."category"
       ORDER BY SUM(li."quantity" * li."unitPrice") DESC
       LIMIT ${TOP_ROWS}`,
      this.rangeParams(input),
    );
    return rows.map((row) => ({
      productId: row.productId,
      name: row.name,
      category: row.category,
      quantity: num(row.quantity),
      revenue: num(row.revenue),
      profit:
        withProfit && row.cost !== null
          ? num(row.costedRevenue) - num(row.cost)
          : null,
    }));
  }

  private async salesByCategory(
    input: TInsightsInput,
  ): Promise<TInsights["salesByCategory"]> {
    const rows = await this.rows<{ category: string | null; revenue: string }>(
      `SELECT p."category" AS "category",
              SUM(li."quantity" * li."unitPrice") AS "revenue"
       ${SALE_LINES}
       GROUP BY p."category"
       ORDER BY SUM(li."quantity" * li."unitPrice") DESC
       LIMIT ${TOP_ROWS}`,
      this.rangeParams(input),
    );
    // One row with no category is "nothing is categorised" — not a breakdown.
    if (rows.length === 1 && rows[0]?.category === null) return [];
    return rows.map((row) => ({
      category: row.category,
      revenue: num(row.revenue),
    }));
  }

  /** `null` when no line in range carries a cost — there is nothing to report. */
  private async profit(input: TInsightsInput): Promise<TInsights["profit"]> {
    const row = await this.row<{
      lines: string;
      revenue: string;
      cost: string;
      belowCost: string;
      belowMin: string;
    }>(
      `SELECT COUNT(*) AS "lines",
              COALESCE(SUM(li."quantity" * li."unitPrice"), 0) AS "revenue",
              COALESCE(SUM(li."costAmount"), 0) AS "cost",
              COUNT(*) FILTER (WHERE li."unitPrice" < li."unitCost") AS "belowCost",
              COUNT(*) FILTER (
                WHERE p."minSalePrice" IS NOT NULL AND li."unitPrice" < p."minSalePrice"
              ) AS "belowMin"
       ${SALE_LINES}
         AND li."costAmount" IS NOT NULL
         AND li."stockReturnedAt" IS NULL`,
      this.rangeParams(input),
    );
    if (!row || num(row.lines) === 0) return null;

    const revenue = num(row.revenue);
    const cost = num(row.cost);
    const grossProfit = revenue - cost;
    return {
      revenue,
      cost,
      grossProfit,
      marginPercent: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
      linesBelowCost: num(row.belowCost),
      linesBelowMinPrice: num(row.belowMin),
    };
  }

  private async inventory(
    input: TInsightsInput,
    batchTracking: boolean,
  ): Promise<TInventory> {
    const { tenantId, canViewCost } = input;
    const cost = (value: unknown) => (canViewCost ? num(value) : null);

    const [products, dead, drafts, suppliers, expiry, movement, workflow] =
      await Promise.all([
        this.row<{
          active: string;
          outOfStock: string;
          lowStock: string;
          value: string;
        }>(
          `SELECT
             COUNT(*) FILTER (WHERE p."isActive") AS "active",
             COUNT(*) FILTER (
               WHERE p."isActive" AND p."trackInventory" AND p."quantityOnHand" <= 0
             ) AS "outOfStock",
             COUNT(*) FILTER (
               WHERE p."reorderLevel" IS NOT NULL AND p."quantityOnHand" <= p."reorderLevel"
             ) AS "lowStock",
             COALESCE(SUM(p."quantityOnHand" * p."averageCost") FILTER (
               WHERE p."trackInventory" AND p."quantityOnHand" > 0
             ), 0) AS "value"
           FROM "products" p
           WHERE p."tenantId" = $1 AND p."deletedAt" IS NULL`,
          [tenantId],
        ),
        // On the shelf since before the window, and not one sale inside it.
        this.row<{ count: string; value: string }>(
          `SELECT COUNT(*) AS "count",
                  COALESCE(SUM(p."quantityOnHand" * p."averageCost"), 0) AS "value"
           FROM "products" p
           WHERE p."tenantId" = $1
             AND p."deletedAt" IS NULL
             AND p."trackInventory"
             AND p."quantityOnHand" > 0
             AND EXISTS (
               SELECT 1 FROM "inventory_movements" m
               WHERE m."productId" = p."id" AND m."qtyIn" > 0
                 AND m."occurredAt" < now() - interval '${DEAD_STOCK_DAYS} days'
             )
             AND NOT EXISTS (
               SELECT 1 FROM "inventory_movements" m
               WHERE m."productId" = p."id"
                 AND m."type" = '${EInventoryMovementType.SALE_OUT}'
                 AND m."occurredAt" >= now() - interval '${DEAD_STOCK_DAYS} days'
             )`,
          [tenantId],
        ),
        this.row<{ count: string }>(
          `SELECT COUNT(*) AS "count" FROM "opening_stocks" o
           WHERE o."tenantId" = $1 AND o."deletedAt" IS NULL
             AND o."status" = '${EOpeningStockStatus.DRAFT}'`,
          [tenantId],
        ),
        this.row<{ count: string }>(
          `SELECT COUNT(*) AS "count" FROM "suppliers" s
           WHERE s."tenantId" = $1 AND s."deletedAt" IS NULL
             AND s."status" = '${ESupplierStatus.ACTIVE}'
             AND (s."lastAtlCheckDate" IS NULL
               OR s."lastAtlCheckDate" < CURRENT_DATE - ${ATL_CHECK_DAYS})`,
          [tenantId],
        ),
        batchTracking ? this.expiry(tenantId) : null,
        canViewCost
          ? this.row<{ stockIn: string; stockOut: string; writeOff: string; sold: string }>(
              `SELECT
                 COALESCE(SUM(m."value") FILTER (WHERE m."qtyIn" > 0), 0) AS "stockIn",
                 COALESCE(SUM(m."value") FILTER (WHERE m."qtyOut" > 0), 0) AS "stockOut",
                 COALESCE(SUM(m."value") FILTER (
                   WHERE m."qtyOut" > 0 AND m."type" = '${EInventoryMovementType.ADJUSTMENT}'
                 ), 0) AS "writeOff",
                 COALESCE(SUM(m."value") FILTER (
                   WHERE m."type" = '${EInventoryMovementType.SALE_OUT}'
                 ), 0) AS "sold"
               FROM "inventory_movements" m
               WHERE m."tenantId" = $1 AND m."occurredAt" BETWEEN $2 AND $3`,
              [tenantId, input.start, input.end],
            )
          : null,
        this.workflow(tenantId),
      ]);

    const stockValue = num(products?.value);
    const days = Math.max(
      1,
      Math.round((input.end.getTime() - input.start.getTime()) / 86_400_000),
    );
    const soldPerDay = num(movement?.sold) / days;

    return {
      activeProducts: num(products?.active),
      outOfStockProducts: num(products?.outOfStock),
      lowStockProducts: num(products?.lowStock),
      stockValue: cost(stockValue),
      expiry: expiry
        ? {
            expired: { count: num(expiry.expiredCount), value: cost(expiry.expiredValue) },
            within30Days: { count: num(expiry.count30), value: cost(expiry.value30) },
            within60Days: { count: num(expiry.count60), value: cost(expiry.value60) },
            within90Days: { count: num(expiry.count90), value: cost(expiry.value90) },
          }
        : null,
      deadStock: { count: num(dead?.count), value: cost(dead?.value) },
      draftOpeningStocks: num(drafts?.count),
      staleAtlSuppliers: num(suppliers?.count),
      workflow,
      movement: movement
        ? {
            stockInValue: num(movement.stockIn),
            stockOutValue: num(movement.stockOut),
            writeOffValue: num(movement.writeOff),
            daysOfStock:
              soldPerDay > 0 ? Math.round(stockValue / soldPerDay) : null,
          }
        : null,
    };
  }

  /** Purchasing and stock documents that are waiting on someone. */
  private async workflow(
    tenantId: string,
  ): Promise<NonNullable<TInventory["workflow"]>> {
    const count = (table: string, condition: string) => `
      (SELECT COUNT(*) FROM "${table}" d
        WHERE d."tenantId" = $1 AND d."deletedAt" IS NULL AND ${condition})`;
    const status = (...values: string[]) =>
      `d."status" IN (${values.map((value) => `'${value}'`).join(", ")})`;

    const row = await this.row<Record<keyof NonNullable<TInventory["workflow"]>, string>>(
      `SELECT
         ${count("purchase_orders", status(EPurchaseOrderStatus.DRAFT))} AS "purchaseOrdersToApprove",
         ${count(
           "purchase_orders",
           status(EPurchaseOrderStatus.APPROVED, EPurchaseOrderStatus.PARTIALLY_RECEIVED),
         )} AS "purchaseOrdersOpen",
         ${count(
           "goods_receipts",
           `${status(EGoodsReceiptStatus.POSTED)} AND EXISTS (
              SELECT 1 FROM "goods_receipt_items" i
              WHERE i."goodsReceiptId" = d."id" AND i."deletedAt" IS NULL
                AND i."acceptedQty" > i."invoicedQty")`,
         )} AS "receiptsNotInvoiced",
         ${count("stock_transfers", status(EStockTransferStatus.IN_TRANSIT))} AS "transfersInTransit",
         ${count(
           "stock_adjustments",
           status(EStockAdjustmentStatus.PENDING_APPROVAL),
         )} AS "adjustmentsToApprove",
         ${count("stock_counts", status(EStockCountStatus.DRAFT))} AS "openStockCounts"`,
      [tenantId],
    );
    return {
      purchaseOrdersToApprove: num(row?.purchaseOrdersToApprove),
      purchaseOrdersOpen: num(row?.purchaseOrdersOpen),
      receiptsNotInvoiced: num(row?.receiptsNotInvoiced),
      transfersInTransit: num(row?.transfersInTransit),
      adjustmentsToApprove: num(row?.adjustmentsToApprove),
      openStockCounts: num(row?.openStockCounts),
    };
  }

  /**
   * What is owed to suppliers now, and what was bought in the range.
   *
   * Purchases can be in any currency, so each amount is put into the base
   * currency at its own document's rate before it is added up — the cards
   * show one figure, and it has to be in one currency.
   */
  private async payables(
    input: TInsightsInput,
  ): Promise<NonNullable<TInsights["payables"]>> {
    const { tenantId } = input;
    const [owed, advances, bought, tax] = await Promise.all([
      this.row<{ outstanding: string; overdue: string; week: string }>(
        `SELECT
           COALESCE(SUM((p."totalAmount" - p."paidAmount") * COALESCE(p."conversionRate", 1)), 0) AS "outstanding",
           COALESCE(SUM((p."totalAmount" - p."paidAmount") * COALESCE(p."conversionRate", 1)) FILTER (
             WHERE COALESCE(p."dueDate", p."purchaseDate"::date) < CURRENT_DATE
           ), 0) AS "overdue",
           COALESCE(SUM((p."totalAmount" - p."paidAmount") * COALESCE(p."conversionRate", 1)) FILTER (
             WHERE COALESCE(p."dueDate", p."purchaseDate"::date)
               BETWEEN CURRENT_DATE AND CURRENT_DATE + 7
           ), 0) AS "week"
         FROM "purchases" p
         WHERE p."tenantId" = $1 AND p."deletedAt" IS NULL
           AND p."status" = '${EPurchaseStatus.POSTED}'
           AND p."totalAmount" > p."paidAmount"`,
        [tenantId],
      ),
      this.row<{ advances: string }>(
        `SELECT COALESCE(SUM(sp."unallocatedAmount" * COALESCE(sp."conversionRate", 1)), 0) AS "advances"
         FROM "supplier_payments" sp
         WHERE sp."tenantId" = $1 AND sp."deletedAt" IS NULL
           AND sp."status" = '${ESupplierPaymentStatus.POSTED}'`,
        [tenantId],
      ),
      this.row<{ amount: string; count: string }>(
        `SELECT COALESCE(SUM(p."totalAmount" * COALESCE(p."conversionRate", 1)), 0) AS "amount", COUNT(*) AS "count"
         FROM "purchases" p
         WHERE p."tenantId" = $1 AND p."deletedAt" IS NULL
           AND p."status" = '${EPurchaseStatus.POSTED}'
           AND p."purchaseDate" BETWEEN $2 AND $3`,
        [tenantId, input.start, input.end],
      ),
      this.row<{ tax: string }>(
        `SELECT COALESCE(SUM(r."salesTaxAmount"), 0) AS "tax"
         FROM "input_tax_records" r
         WHERE r."tenantId" = $1 AND r."deletedAt" IS NULL
           AND r."taxPeriod" = TO_CHAR(CURRENT_DATE, 'YYYY-MM')`,
        [tenantId],
      ),
    ]);
    return {
      outstanding: num(owed?.outstanding),
      overdue: num(owed?.overdue),
      dueThisWeek: num(owed?.week),
      advances: num(advances?.advances),
      purchasesAmount: num(bought?.amount),
      purchasesCount: num(bought?.count),
      inputTaxThisMonth: num(tax?.tax),
    };
  }

  /** Stock still on hand by how soon its batch expires. */
  private expiry(tenantId: string) {
    const window = (days: number) =>
      `b."expiryDate" >= CURRENT_DATE AND b."expiryDate" <= CURRENT_DATE + ${days}`;
    const pair = (name: string, condition: string) => `
      COUNT(*) FILTER (WHERE ${condition}) AS "count${name}",
      COALESCE(SUM(sb."quantity" * p."averageCost") FILTER (WHERE ${condition}), 0) AS "value${name}"`;

    return this.row<{
      expiredCount: string;
      expiredValue: string;
      count30: string;
      value30: string;
      count60: string;
      value60: string;
      count90: string;
      value90: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE b."expiryDate" < CURRENT_DATE) AS "expiredCount",
         COALESCE(SUM(sb."quantity" * p."averageCost")
           FILTER (WHERE b."expiryDate" < CURRENT_DATE), 0) AS "expiredValue",
         ${pair("30", window(30))},
         ${pair("60", window(60))},
         ${pair("90", window(90))}
       FROM "stock_balances" sb
       JOIN "batches" b ON b."id" = sb."batchId"
       JOIN "products" p ON p."id" = sb."productId"
       WHERE sb."tenantId" = $1
         AND sb."quantity" > 0
         AND b."expiryDate" IS NOT NULL`,
      [tenantId],
    );
  }
}
