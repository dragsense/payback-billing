import { Injectable } from "@nestjs/common";
import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type IStaffDashboardStats,
  type TBusinessDashboardQuery,
  type TPermissionAction,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { permissionNamesAllow } from "../../../common/roles";
import { BILLING_QUERY } from "../../billings/billings.service";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { BusinessDashboardService } from "../business/business-dashboard.service";

@Injectable()
export class StaffDashboardService {
  constructor(
    private readonly entityService: EntityService,
    private readonly business: BusinessDashboardService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * The business dashboard with the revenue taken out — staff see the
   * workload (counts, what is pending and overdue), not what the business
   * earns — plus what this staff member collected themselves.
   *
   * `dashboards:read` opens the page; each block on it then needs the
   * permission for the data it shows (`sections`). A block the staff member
   * may not see comes back empty, so hiding it in the UI is only cosmetic.
   */
  async getStats(
    query: TBusinessDashboardQuery = {},
  ): Promise<IStaffDashboardStats> {
    const userId = RequestContext.get("userId");
    const level = RequestContext.get("userLevel");
    const names =
      userId && level !== undefined
        ? await this.permissions.resolveForUser({ id: userId, level })
        : [];
    // `manage` on the resource and the wildcard pass too — see `permissionNamesAllow`.
    const can = (resource: EResource, action: TPermissionAction) =>
      permissionNamesAllow(names, resource, action);
    const sections = {
      billings: can(EResource.BILLINGS, EPermissionAction.READ),
      collections: can(EResource.BILLINGS, EPermissionExtraAction.PAY),
      renewals: can(EResource.CLIENT_SUBSCRIPTIONS, EPermissionAction.READ),
      sales: can(EResource.BILLINGS, EPermissionAction.READ),
      stock: can(EResource.PRODUCTS, EPermissionAction.READ),
      cost: can(EResource.PRODUCTS, EPermissionExtraAction.VIEW_COST),
      payables: can(EResource.PAYABLES, EPermissionAction.READ),
    };

    // Cost and profit are never even worked out for a reader without the grant.
    const stats = await this.business.getStats(query, {
      canViewCost: sections.cost,
    });
    const insights = stats.insights;

    const collectedRow =
      userId && sections.collections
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
      sections,
      overview: {
        ...stats.overview,
        paidRevenueThisMonth: 0,
        ...(sections.billings ? {} : { pendingBillings: 0, overdueBillings: 0 }),
      },
      billing: sections.billings
        ? stats.billing
        : {
            totalBillings: 0,
            paidBillings: 0,
            pendingBillings: 0,
            overdueBillings: 0,
            paymentSuccessRate: 0,
          },
      currencyTotals: sections.billings
        ? stats.currencyTotals.map((row) => ({
            ...row,
            totalAmount: 0,
            paidAmount: 0,
            averageAmount: 0,
          }))
        : [],
      revenueTimeline: { ...stats.revenueTimeline, points: [] },
      statusMix: sections.billings ? stats.statusMix : [],
      recentBillings: sections.billings ? stats.recentBillings : [],
      upcomingRenewals: sections.renewals ? stats.upcomingRenewals : [],
      collectedAmount: Number(collectedRow?.total ?? 0),
      insights: insights && {
        ...insights,
        salesReturns: sections.sales
          ? insights.salesReturns
          : { amount: 0, count: 0 },
        topCustomers: sections.sales ? insights.topCustomers : [],
        topProducts: sections.sales ? insights.topProducts : [],
        salesByCategory: sections.sales ? insights.salesByCategory : [],
        inventory: sections.stock ? insights.inventory : null,
        payables: sections.payables ? (insights.payables ?? null) : null,
        profit: sections.cost ? insights.profit : null,
      },
    };
  }
}
