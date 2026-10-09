import { Injectable } from "@nestjs/common";
import type {
  IStaffDashboardStats,
  TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BILLING_QUERY } from "../../billings/billings.service";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { BusinessDashboardService } from "../business/business-dashboard.service";

@Injectable()
export class StaffDashboardService {
  constructor(
    private readonly entityService: EntityService,
    private readonly business: BusinessDashboardService,
  ) {}

  /**
   * The business dashboard with the revenue taken out — staff see the
   * workload (counts, what is pending and overdue), not what the business
   * earns — plus what this staff member collected themselves.
   */
  async getStats(
    query: TBusinessDashboardQuery = {},
  ): Promise<IStaffDashboardStats> {
    const stats = await this.business.getStats(query);
    const userId = RequestContext.get("userId");

    const collectedRow = userId
      ? await this.entityService
          .query(
            BillingEntity,
            BILLING_QUERY,
            {
              page: 1,
              limit: 1,
              collectedByUserId: userId,
              billingCurrency: stats.currency,
            },
            { access: [] },
          )
          .then((qb) =>
            qb
              .andWhere('billing."createdAt" BETWEEN :start AND :end', {
                start: new Date(`${stats.dateRange.from}T00:00:00.000Z`),
                end: new Date(`${stats.dateRange.to}T23:59:59.999Z`),
              })
              .select("COALESCE(SUM(billing.paidAmount), 0)", "total")
              // A sum has no rows to order — the list's default sort would
              // make Postgres demand a GROUP BY.
              .orderBy()
              .getRawOne<{ total: string }>(),
          )
      : undefined;

    return {
      ...stats,
      overview: { ...stats.overview, paidRevenueThisMonth: 0 },
      currencyTotals: stats.currencyTotals.map((row) => ({
        ...row,
        totalAmount: 0,
        paidAmount: 0,
        averageAmount: 0,
      })),
      revenueTimeline: { ...stats.revenueTimeline, points: [] },
      collectedAmount: Number(collectedRow?.total ?? 0),
    };
  }
}
