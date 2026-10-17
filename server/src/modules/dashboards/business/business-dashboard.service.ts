import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  billingDisplayStatus,
  EResource,
  ESubscriptionBillingCurrency,
  type IBusinessDashboardStats,
  type TBusinessDashboardQuery,
  ESubscriptionAssignmentStatus,
  EPermissionAction,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BILLING_QUERY } from "../../billings/billings.service";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { billingPaymentSql } from "../../billings/lib/payment-sql";
import { CLIENT_SUBSCRIPTION_PLAN_QUERY } from "../../client-subscription-plans/client-subscription-plans.service";
import { ClientSubscriptionPlanEntity } from "../../client-subscription-plans/entities";
import { CLIENT_SUBSCRIPTION_QUERY } from "../../client-subscriptions/client-subscriptions.service";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { CLIENT_QUERY } from "../../clients/clients.service";
import { ClientEntity } from "../../clients/entities";
import { PRODUCT_QUERY } from "../../products/products.service";
import { ProductEntity } from "../../products/entities";
import { STAFF_QUERY, StaffService } from "../../staff/staff.service";
import { StaffEntity } from "../../staff/entities";
import { BusinessInsightsService } from "./business-insights.service";

/** Ranges up to this many days chart per day; longer ones per month. */
export const DAILY_BUCKET_MAX_DAYS = 62;

/** Payment is worked out from the money and the due date, never stored. */
const PAYMENT = billingPaymentSql("billing");

/** Still owing something and past its due date. */
const OVERDUE_SQL = PAYMENT.overdue;

/** Money actually received — a part-paid billing counts only its paid part. */
const COLLECTED_SQL = PAYMENT.collected;

/** Owing but not yet past due — part-paid billings included. */
const PENDING_SQL = `(${PAYMENT.owing} AND NOT ${OVERDUE_SQL})`;

/** Charged amount; credit notes and cancelled/refunded billings count as zero. */
const CHARGED_SQL = `(CASE WHEN ${PAYMENT.charge} THEN billing.amount ELSE 0 END)`;

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Every bucket key between two dates, so quiet periods chart as zero. */
export function bucketKeys(start: Date, end: Date, byDay: boolean): string[] {
  const keys: string[] = [];
  const cursor = new Date(
    Date.UTC(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      byDay ? start.getUTCDate() : 1,
    ),
  );
  while (cursor <= end) {
    keys.push(toIsoDate(cursor).slice(0, byDay ? 10 : 7));
    if (byDay) cursor.setUTCDate(cursor.getUTCDate() + 1);
    else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return keys;
}

@Injectable()
export class BusinessDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly insights: BusinessInsightsService,
    private readonly staff: StaffService,
  ) {}

  async onModuleInit() {
    // A dashboard is only ever read — there is nothing to create or edit.
    await this.permissions.ensureResource(EResource.DASHBOARDS, {
      actions: [EPermissionAction.READ],
    });
  }

  /** The currency the business has raised the most billings in. */
  private async mostUsedCurrency(): Promise<ESubscriptionBillingCurrency> {
    const row = await this.entityService
      .query(BillingEntity, BILLING_QUERY, { page: 1, limit: 1 }, { access: [] })
      .then((qb) =>
        qb
          .select('billing."billingCurrency"::text', "currency")
          .addSelect("COUNT(*)", "count")
          .groupBy('billing."billingCurrency"')
          .orderBy('"count"', "DESC")
          .limit(1)
          .getRawOne<{ currency: ESubscriptionBillingCurrency }>(),
      );
    return row?.currency ?? ESubscriptionBillingCurrency.USD;
  }

  async getStats(
    query: TBusinessDashboardQuery = {},
    options: {
      /**
       * Work out stock value and profit. On for the business's own
       * dashboard; the staff dashboard passes the reader's own permission.
       */
      canViewCost?: boolean;
    } = {},
  ): Promise<IBusinessDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    if (!tenantId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );

    // Default range: the last 30 days, as on the platform-owner dashboard.
    const defaultFromDate = new Date(now);
    defaultFromDate.setUTCDate(defaultFromDate.getUTCDate() - 29);
    const from = query.from ?? toIsoDate(defaultFromDate);
    const to = query.to ?? toIsoDate(now);
    const isDefault = !query.from || !query.to;
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T23:59:59.999Z`);
    const byDay =
      (end.getTime() - start.getTime()) / 86_400_000 <= DAILY_BUCKET_MAX_DAYS;
    const bucketSql = `TO_CHAR(billing."createdAt" AT TIME ZONE 'UTC', '${
      byDay ? "YYYY-MM-DD" : "YYYY-MM"
    }')`;

    const currency = query.currency ?? (await this.mostUsedCurrency());

    /** Scoped billings in the currency, created inside the range, ready for an aggregate. */
    const billingsInRange = () =>
      this.entityService
        .query(
          BillingEntity,
          BILLING_QUERY,
          { page: 1, limit: 1, billingCurrency: currency },
          { access: [] },
        )
        .then((qb) =>
          qb
            .andWhere('billing."createdAt" BETWEEN :start AND :end', {
              start,
              end,
            })
            // An aggregate has no rows to order — see the monthly sum below.
            .orderBy(),
        );

    const [
      totalClients,
      activeClients,
      newClients,
      subscriptionSpread,
      totalPlans,
      disabledPlans,
      currencyRows,
      timelineRows,
      statusRows,
      activeClientSubscriptions,
      totalStaff,
      lowStockProducts,
      pendingBillings,
      overdueBillings,
      paidRevenueRow,
      recentBillingsRaw,
      upcomingRenewalsRaw,
    ] = await Promise.all([
      this.entityService.query(
        ClientEntity,
        CLIENT_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) => qb.getCount()),
      this.entityService.query(
        ClientEntity,
        CLIENT_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) =>
        qb
          .innerJoin("client.user", "activeUser")
          .andWhere("activeUser.isActive = true")
          .getCount(),
      ),
      this.entityService.query(
        ClientEntity,
        CLIENT_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) =>
        qb
          .andWhere('client."createdAt" BETWEEN :start AND :end', {
            start,
            end,
          })
          .getCount(),
      ),
      // How far active subscriptions reach: distinct clients, distinct plans.
      this.entityService.query(
        ClientSubscriptionEntity,
        CLIENT_SUBSCRIPTION_QUERY,
        { page: 1, limit: 1, status: ESubscriptionAssignmentStatus.ACTIVE },
        { access: [] },
      ).then((qb) =>
        qb
          .select('COUNT(DISTINCT assignment."clientId")', "clients")
          .addSelect(
            'COUNT(DISTINCT assignment."clientSubscriptionId")',
            "plans",
          )
          .orderBy()
          .getRawOne<{ clients: string; plans: string }>(),
      ),
      this.entityService.query(
        ClientSubscriptionPlanEntity,
        CLIENT_SUBSCRIPTION_PLAN_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) => qb.getCount()),
      this.entityService.query(
        ClientSubscriptionPlanEntity,
        CLIENT_SUBSCRIPTION_PLAN_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) =>
        qb.andWhere("clientSubscriptionPlan.enabled = false").getCount(),
      ),
      billingsInRange().then((qb) =>
        qb
          .select('billing."billingCurrency"::text', "currency")
          .addSelect(`COALESCE(SUM(${CHARGED_SQL}), 0)`, "totalAmount")
          .addSelect(`COALESCE(SUM(${COLLECTED_SQL}), 0)`, "paidAmount")
          .addSelect(
            `COALESCE(SUM(CASE WHEN ${PENDING_SQL} THEN ${PAYMENT.outstanding} ELSE 0 END), 0)`,
            "pendingAmount",
          )
          .addSelect(
            `COALESCE(SUM(CASE WHEN ${OVERDUE_SQL} THEN ${PAYMENT.outstanding} ELSE 0 END), 0)`,
            "overdueAmount",
          )
          .addSelect(
            `COALESCE(AVG(billing.amount) FILTER (WHERE ${PAYMENT.charge}), 0)`,
            "averageAmount",
          )
          .addSelect(`COUNT(*) FILTER (WHERE ${PAYMENT.charge})`, "totalCount")
          .addSelect(
            `COUNT(*) FILTER (WHERE ${PAYMENT.charge} AND ${PAYMENT.paid})`,
            "paidCount",
          )
          .addSelect(
            `COUNT(*) FILTER (WHERE ${PENDING_SQL})`,
            "pendingCount",
          )
          .addSelect(`COUNT(*) FILTER (WHERE ${OVERDUE_SQL})`, "overdueCount")
          .groupBy('billing."billingCurrency"')
          .orderBy('"totalCount"', "DESC")
          .getRawMany<Record<string, string>>(),
      ),
      billingsInRange().then((qb) =>
        qb
          .select('billing."billingCurrency"::text', "currency")
          .addSelect(bucketSql, "period")
          .addSelect(`COALESCE(SUM(${CHARGED_SQL}), 0)`, "total")
          .addSelect(`COALESCE(SUM(${COLLECTED_SQL}), 0)`, "paid")
          .groupBy('billing."billingCurrency"')
          .addGroupBy(bucketSql)
          .getRawMany<Record<string, string>>(),
      ),
      billingsInRange().then((qb) =>
        qb
          .select(PAYMENT.display, "status")
          .addSelect("COUNT(*)", "count")
          .groupBy(PAYMENT.display)
          .orderBy('"count"', "DESC")
          .getRawMany<{ status: string; count: string }>(),
      ),
      this.entityService.query(
        ClientSubscriptionEntity,
        CLIENT_SUBSCRIPTION_QUERY,
        { page: 1, limit: 1, status: ESubscriptionAssignmentStatus.ACTIVE },
        { access: [] },
      ).then((qb) => qb.getCount()),
      this.entityService.query(
        StaffEntity,
        STAFF_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) => qb.getCount()),
      this.entityService.query(
        ProductEntity,
        PRODUCT_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) =>
        qb
          .andWhere("product.reorderLevel IS NOT NULL")
          .andWhere("product.quantityOnHand <= product.reorderLevel")
          .getCount(),
      ),
      this.entityService.query(
        BillingEntity,
        BILLING_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) => qb.andWhere(PENDING_SQL).getCount()),
      this.entityService.query(
        BillingEntity,
        BILLING_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      ).then((qb) => qb.andWhere(OVERDUE_SQL).getCount()),
      this.entityService.query(
        BillingEntity,
        BILLING_QUERY,
        {
          page: 1,
          limit: 1,
          billingCurrency: currency,
        },
        { access: [] },
      ).then((qb) =>
        qb
          .andWhere('billing."createdAt" >= :monthStart', { monthStart })
          .select(`COALESCE(SUM(${COLLECTED_SQL}), 0)`, "total")
          // A sum has no rows to order — the list's default sort would make
          // Postgres demand a GROUP BY.
          .orderBy()
          .getRawOne<{ total: string }>(),
      ),
      this.entityService.query(
        BillingEntity,
        BILLING_QUERY,
        { page: 1, limit: 5 },
        { access: [] },
      ).then((qb) => qb.take(5).getMany()),
      this.entityService.query(
        ClientSubscriptionEntity,
        CLIENT_SUBSCRIPTION_QUERY,
        {
          page: 1,
          limit: 5,
          status: ESubscriptionAssignmentStatus.ACTIVE,
          _relations: ["client", "client.user", "clientSubscription"],
        },
        { access: [] },
      ).then((qb) =>
        qb.orderBy("assignment.accessUntil", "ASC").take(5).getMany(),
      ),
    ]);

    const currencyTotals = currencyRows.map((row) => ({
      currency: row.currency,
      totalAmount: Number(row.totalAmount),
      paidAmount: Number(row.paidAmount),
      pendingAmount: Number(row.pendingAmount),
      overdueAmount: Number(row.overdueAmount),
      averageAmount: Number(row.averageAmount),
      totalCount: Number(row.totalCount),
      paidCount: Number(row.paidCount),
      pendingCount: Number(row.pendingCount),
      overdueCount: Number(row.overdueCount),
    }));
    const sumCount = (
      key: "totalCount" | "paidCount" | "pendingCount" | "overdueCount",
    ) => currencyTotals.reduce((sum, row) => sum + row[key], 0);
    const totalBillings = sumCount("totalCount");
    const paidBillings = sumCount("paidCount");

    const periods = bucketKeys(start, end, byDay);
    const timelineByKey = new Map(
      timelineRows.map((row) => [`${row.currency}|${row.period}`, row]),
    );

    const insights = await this.insights.get({
      tenantId: String(tenantId),
      currency,
      start,
      end,
      canViewCost: options.canViewCost ?? true,
    });
    const staffPay = await this.staff.payStats({ from, to, currency });

    return {
      dateRange: { from, to, isDefault },
      currency,
      insights,
      staffPay,
      billing: {
        totalBillings,
        paidBillings,
        pendingBillings: sumCount("pendingCount"),
        overdueBillings: sumCount("overdueCount"),
        paymentSuccessRate:
          totalBillings > 0
            ? Math.round((paidBillings / totalBillings) * 10_000) / 100
            : 0,
      },
      currencyTotals,
      revenueTimeline: {
        granularity: byDay ? "day" : "month",
        points: currencyTotals.flatMap(({ currency }) =>
          periods.map((period) => {
            const row = timelineByKey.get(`${currency}|${period}`);
            return {
              currency,
              period,
              total: Number(row?.total ?? 0),
              paid: Number(row?.paid ?? 0),
            };
          }),
        ),
      },
      statusMix: statusRows.map((row) => ({
        status: row.status,
        count: Number(row.count),
      })),
      overview: {
        totalClients,
        activeClients,
        newClients,
        activeClientSubscriptions,
        unsubscribedClients: Math.max(
          0,
          totalClients - Number(subscriptionSpread?.clients ?? 0),
        ),
        totalPlans,
        plansInUse: Number(subscriptionSpread?.plans ?? 0),
        disabledPlans,
        totalStaff,
        lowStockProducts,
        pendingBillings,
        overdueBillings,
        paidRevenueThisMonth: Number(paidRevenueRow?.total ?? 0),
      },
      recentBillings: recentBillingsRaw.map((billing) => ({
        id: billing.id,
        title: billing.title,
        amount: Number(billing.amount),
        currency: billing.billingCurrency,
        status: billingDisplayStatus(billing),
        dueDate: billing.dueDate.toISOString(),
      })),
      upcomingRenewals: upcomingRenewalsRaw.map((row) => ({
        id: row.id,
        clientName: row.client?.user?.fullName ?? "—",
        planTitle: row.clientSubscription?.title ?? "—",
        accessUntil: row.accessUntil ? row.accessUntil.toISOString() : null,
      })),
    };
  }
}
