import { Injectable } from "@nestjs/common";
import {
  EBillingStatus,
  EBillingType,
  ESubscriptionBillingCurrency,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { InventorySettingsService } from "../../inventory-settings";

type TInsights = NonNullable<IBusinessDashboardStats["insights"]>;

export type TInsightsInput = {
  tenantId: string;
  currency: ESubscriptionBillingCurrency;
  start: Date;
  end: Date;
  /** `products:view_cost` — without it no cost or profit figure is worked out. */
  canViewCost: boolean;
};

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
 * The dashboard's figures beyond billing: returns, and — once the business
 * keeps stock — what the sales earned.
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

    const [salesReturns, profit] = await Promise.all([
      this.salesReturns(input),
      showProfit ? this.profit(input) : null,
    ]);

    return { salesReturns, profit };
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
}
