import { Injectable, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  EBillingStatus,
  EResource,
  ESubscriptionBillingCurrency,
  type IPlatformOwnerDashboardStats,
  type TPlatformOwnerDashboardQuery,
  ESubscriptionAssignmentStatus,
  EPermissionAction,
} from "@payback-billing/contracts";
import { Between, Repository } from "typeorm";
import { PermissionsService } from "../../../common/base";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { BusinessIntegrationEntity } from "../../business-integrations/entities/business-integration.entity";
import { BusinessSubscriptionEntity } from "../../business-subscriptions/entities/business-subscription.entity";
import { BusinessSubscriptionBillingEntity } from "../../business-subscriptions/entities";
import { billingPaymentSql } from "../../billings/lib/payment-sql";
import {
  bucketKeys,
  DAILY_BUCKET_MAX_DAYS,
} from "../business/business-dashboard.service";

function startOfDayIso(iso: string): Date {
  const d = new Date(`${iso}T00:00:00.000Z`);
  return d;
}

function endOfDayIso(iso: string): Date {
  const d = new Date(`${iso}T23:59:59.999Z`);
  return d;
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Platform-wide aggregates across every tenant — the whole point of the
 * PLATFORM_OWNER-only dashboard (`@RequireUserLevels(EUserLevels.PLATFORM_OWNER)`
 * on the controller). Deliberately unscoped, like the platform-owner/bootstrap
 * lookups in `BaseUsersService` / `BaseBusinessService`.
 */
const PAY = billingPaymentSql("b");

@Injectable()
export class PlatformOwnerDashboardService implements OnModuleInit {
  constructor(
    @InjectRepository(BusinessEntity)
    private readonly businesses: Repository<BusinessEntity>,
    @InjectRepository(BusinessSubscriptionEntity)
    private readonly businessSubscriptions: Repository<BusinessSubscriptionEntity>,
    @InjectRepository(BusinessSubscriptionBillingEntity)
    private readonly subscriptionBillings: Repository<BusinessSubscriptionBillingEntity>,
    @InjectRepository(BillingEntity)
    private readonly billings: Repository<BillingEntity>,
    @InjectRepository(BusinessIntegrationEntity)
    private readonly integrations: Repository<BusinessIntegrationEntity>,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    // A dashboard is only ever read — there is nothing to create or edit.
    await this.permissions.ensureResource(EResource.DASHBOARDS, {
      actions: [EPermissionAction.READ],
    });
  }

  /** The currency with the most billings platform-wide. */
  private async mostUsedCurrency(): Promise<ESubscriptionBillingCurrency> {
    const rows = (await this.billings.query(
      `
      SELECT b."billingCurrency"::text as currency
      FROM billings b
      WHERE b."deletedAt" IS NULL
      GROUP BY b."billingCurrency"
      ORDER BY COUNT(*) DESC
      LIMIT 1
      `,
    )) as Array<{ currency: ESubscriptionBillingCurrency }>;
    return rows[0]?.currency ?? ESubscriptionBillingCurrency.USD;
  }

  async getStats(
    query: TPlatformOwnerDashboardQuery,
  ): Promise<IPlatformOwnerDashboardStats> {
    const now = new Date();
    const defaultTo = toIsoDate(now);
    const defaultFromDate = new Date(now);
    defaultFromDate.setUTCDate(defaultFromDate.getUTCDate() - 29);
    const defaultFrom = toIsoDate(defaultFromDate);

    const from = query.from ?? defaultFrom;
    const to = query.to ?? defaultTo;
    const isDefault = !query.from || !query.to;
    const startDate = startOfDayIso(from);
    const endDate = endOfDayIso(to);
    const currency = query.currency ?? (await this.mostUsedCurrency());
    const byDay =
      (endDate.getTime() - startDate.getTime()) / 86_400_000 <=
      DAILY_BUCKET_MAX_DAYS;
    const bucketFormat = byDay ? "YYYY-MM-DD" : "YYYY-MM";

    const [
      activeBusinessesRow,
      totalBusinesses,
      activeSubscriptions,
      billingTotals,
      timelineRows,
      integratedBusinessesRow,
      integrationCounts,
      glanceRows,
      businessGrowthData,
      subscriptionDistribution,
      billingStatusMix,
    ] = await Promise.all([
      this.businesses
        .createQueryBuilder("business")
        .innerJoin(
          "business_subscriptions",
          "bs",
          `bs."businessId" = business.id AND bs."status" = 'ACTIVE'`,
        )
        .andWhere('bs."createdAt" BETWEEN :start AND :end', {
          start: startDate,
          end: endDate,
        })
        .select("COUNT(DISTINCT business.id)", "count")
        .getRawOne<{ count: string }>(),

      this.businesses.count({
        where: { createdAt: Between(startDate, endDate) },
      }),

      this.businessSubscriptions.count({
        where: {
          status: ESubscriptionAssignmentStatus.ACTIVE,
          createdAt: Between(startDate, endDate),
        },
      }),

      // Every billing in the currency counts, not only subscription ones.
      this.billings.query(
        `
        SELECT
          COUNT(*)::int as total_count,
          COUNT(*) FILTER (WHERE ${PAY.paid})::int as paid_count,
          COUNT(*) FILTER (WHERE ${PAY.unpaid})::int as pending_count,
          COUNT(*) FILTER (WHERE ${PAY.overdue})::int as overdue_count,
          COALESCE(SUM(b.amount), 0)::float as billed,
          COALESCE(SUM(CASE WHEN ${PAY.paid} THEN b.amount ELSE 0 END), 0)::float as paid,
          COALESCE(SUM(CASE WHEN ${PAY.unpaid} THEN b.amount ELSE 0 END), 0)::float as pending_amount,
          COALESCE(SUM(CASE WHEN ${PAY.overdue} THEN b.amount ELSE 0 END), 0)::float as overdue_amount,
          COALESCE(AVG(b.amount), 0)::float as average
        FROM billings b
        WHERE b."createdAt" BETWEEN $1 AND $2
          AND b."deletedAt" IS NULL
          AND b."billingCurrency"::text = $3
        `,
        [startDate, endDate, currency],
      ) as Promise<Array<Record<string, number>>>,

      this.billings.query(
        `
        SELECT
          TO_CHAR(b."createdAt" AT TIME ZONE 'UTC', '${bucketFormat}') as period,
          COALESCE(SUM(b.amount), 0)::float as total,
          COALESCE(SUM(CASE WHEN ${PAY.paid} THEN b.amount ELSE 0 END), 0)::float as paid
        FROM billings b
        WHERE b."createdAt" BETWEEN $1 AND $2
          AND b."deletedAt" IS NULL
          AND b."billingCurrency"::text = $3
        GROUP BY 1
        `,
        [startDate, endDate, currency],
      ) as Promise<Array<{ period: string; total: number; paid: number }>>,

      this.integrations
        .createQueryBuilder("bi")
        // Current standing, like the rest of the top row — not the date range.
        .where("bi.isEnabled = true")
        .select('COUNT(DISTINCT bi."businessId")', "count")
        .getRawOne<{ count: string }>(),

      // The production token is never selected — only counted; the sandbox token does not count.
      this.integrations.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE bi."isEnabled")::int as enabled,
          COUNT(*) FILTER (WHERE bi.token IS NOT NULL AND bi.token <> '')::int as configured
        FROM business_integrations bi
        WHERE bi."deletedAt" IS NULL
        `,
      ) as Promise<Array<{ enabled: number; configured: number }>>,

      // Current standing — deliberately not limited to the date range.
      this.businesses.query(
        `
        SELECT
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE b.status::text = 'active')::int as active,
          COUNT(*) FILTER (WHERE sub.count > 0)::int as subscribed,
          COALESCE(SUM(sub.count), 0)::int as subscriptions,
          (SELECT COUNT(*) FROM subscriptions s WHERE s."deletedAt" IS NULL)::int as plans,
          (SELECT COUNT(*) FROM subscriptions s
            WHERE s."deletedAt" IS NULL AND s.status::text <> 'active')::int as disabled_plans
        FROM businesses b
        LEFT JOIN LATERAL (
          SELECT COUNT(*) as count
          FROM business_subscriptions bs
          WHERE bs."businessId" = b.id
            AND bs.status::text = 'ACTIVE'
            AND bs."deletedAt" IS NULL
        ) sub ON true
        WHERE b."deletedAt" IS NULL
        `,
      ) as Promise<
        Array<{
          total: number;
          active: number;
          subscribed: number;
          subscriptions: number;
          plans: number;
          disabled_plans: number;
        }>
      >,

      this.businesses.query(
        `
        SELECT
          TO_CHAR(DATE_TRUNC('day', b."createdAt"), 'YYYY-MM-DD') as period,
          COUNT(b.id)::int as businesses
        FROM businesses b
        WHERE b."createdAt" BETWEEN $1 AND $2
          AND b."deletedAt" IS NULL
        GROUP BY DATE_TRUNC('day', b."createdAt")
        ORDER BY period ASC
        `,
        [startDate, endDate],
      ) as Promise<Array<{ period: string; businesses: string | number }>>,

      this.businessSubscriptions.query(
        `
        SELECT
          s.title as subscription_title,
          s.color as subscription_color,
          COUNT(DISTINCT bs."businessId")::int as count,
          COALESCE(SUM(
            CASE WHEN ${billingPaymentSql("billing").paid} AND billing."billingCurrency"::text = $3
              AND billing."createdAt" BETWEEN $1 AND $2
              THEN billing.amount ELSE 0 END
          ), 0)::float as revenue
        FROM business_subscriptions bs
        INNER JOIN subscriptions s ON s.id = bs."subscriptionId"
        LEFT JOIN business_subscription_billings bsb
          ON bsb."businessSubscriptionId" = bs.id
        LEFT JOIN billings billing ON billing.id = bsb."billingId"
        -- Current standing: every business on the plan today, whenever it
        -- subscribed. Only the revenue column follows the date range.
        WHERE bs.status::text = 'ACTIVE'
          AND bs."deletedAt" IS NULL
        GROUP BY s.id, s.title, s.color
        ORDER BY count DESC
        `,
        [startDate, endDate, currency],
      ) as Promise<
        Array<{
          subscription_title: string;
          subscription_color: string | null;
          count: string | number;
          revenue: string | number;
        }>
      >,

      this.billings.query(
        `
        SELECT
          b.status::text as status,
          COUNT(b.id)::int as count,
          COALESCE(SUM(b.amount), 0)::float as amount
        FROM billings b
        WHERE b."createdAt" BETWEEN $1 AND $2
          AND b."deletedAt" IS NULL
          AND b."billingCurrency"::text = $3
        GROUP BY b.status
        ORDER BY count DESC
        `,
        [startDate, endDate, currency],
      ) as Promise<
        Array<{
          status: string;
          count: string | number;
          amount: string | number;
        }>
      >,
    ]);

    const totals = billingTotals[0] ?? {};
    const timelineByPeriod = new Map(
      timelineRows.map((row) => [row.period, row]),
    );

    const glance = glanceRows[0];
    const glanceTotal = Number(glance?.total ?? 0);

    return {
      dateRange: { from, to, isDefault },
      currency,
      glance: {
        totalBusinesses: glanceTotal,
        activeBusinesses: Number(glance?.active ?? 0),
        inactiveBusinesses: glanceTotal - Number(glance?.active ?? 0),
        subscribedBusinesses: Number(glance?.subscribed ?? 0),
        unsubscribedBusinesses: glanceTotal - Number(glance?.subscribed ?? 0),
        activeSubscriptions: Number(glance?.subscriptions ?? 0),
        totalPlans: Number(glance?.plans ?? 0),
        disabledPlans: Number(glance?.disabled_plans ?? 0),
      },
      revenueTimeline: {
        granularity: byDay ? "day" : "month",
        points: bucketKeys(startDate, endDate, byDay).map((period) => ({
          period,
          total: Number(timelineByPeriod.get(period)?.total ?? 0),
          paid: Number(timelineByPeriod.get(period)?.paid ?? 0),
        })),
      },
      overview: {
        activeBusinesses: Number(activeBusinessesRow?.count ?? 0),
        totalBusinesses,
        activeSubscriptions,
        pendingBillings: Number(totals.pending_count ?? 0),
        paidRevenue: Number(totals.paid ?? 0),
        totalBillings: Number(totals.total_count ?? 0),
        paidBillings: Number(totals.paid_count ?? 0),
        billedAmount: Number(totals.billed ?? 0),
        pendingAmount: Number(totals.pending_amount ?? 0),
        overdueBillings: Number(totals.overdue_count ?? 0),
        overdueAmount: Number(totals.overdue_amount ?? 0),
        averageAmount: Number(totals.average ?? 0),
        integratedBusinesses: Number(integratedBusinessesRow?.count ?? 0),
        enabledIntegrations: Number(integrationCounts[0]?.enabled ?? 0),
        configuredIntegrations: Number(integrationCounts[0]?.configured ?? 0),
      },
      businessGrowth: businessGrowthData.map((row) => ({
        period: row.period,
        businesses: Number(row.businesses ?? 0),
      })),
      subscriptionDistribution: subscriptionDistribution.map((row) => ({
        subscriptionTitle: row.subscription_title,
        count: Number(row.count ?? 0),
        revenue: Number(row.revenue ?? 0),
        color: row.subscription_color ?? undefined,
      })),
      billingStatusMix: billingStatusMix.map((row) => ({
        status: row.status,
        count: Number(row.count ?? 0),
        amount: Number(row.amount ?? 0),
      })),
    };
  }
}
