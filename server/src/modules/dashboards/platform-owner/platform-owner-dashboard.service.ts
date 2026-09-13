import { Injectable, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  EBillingStatus,
  EResource,
  type IPlatformOwnerDashboardStats,
  type TPlatformOwnerDashboardQuery,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { Between, Repository } from "typeorm";
import { PermissionsService } from "../../../common/base";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { BusinessIntegrationEntity } from "../../business-integrations/entities/business-integration.entity";
import { BusinessSubscriptionEntity } from "../../business-subscriptions/entities/business-subscription.entity";
import { BusinessSubscriptionBillingEntity } from "../../business-subscriptions/entities";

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
    await this.permissions.ensureResource(EResource.DASHBOARDS);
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

    const [
      activeBusinessesRow,
      totalBusinesses,
      activeSubscriptions,
      pendingBillings,
      paidRevenueRow,
      integratedBusinessesRow,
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

      this.billings.count({
        where: {
          status: EBillingStatus.PENDING,
          createdAt: Between(startDate, endDate),
        },
      }),

      // Every paid billing counts toward revenue, not only subscription ones.
      this.billings
        .createQueryBuilder("billing")
        .where("billing.status = :status", { status: EBillingStatus.PAID })
        .andWhere('billing."createdAt" BETWEEN :start AND :end', {
          start: startDate,
          end: endDate,
        })
        .select("COALESCE(SUM(billing.amount), 0)", "total")
        .getRawOne<{ total: string }>(),

      this.integrations
        .createQueryBuilder("bi")
        .where("bi.isEnabled = true")
        .andWhere('bi."createdAt" BETWEEN :start AND :end', {
          start: startDate,
          end: endDate,
        })
        .select('COUNT(DISTINCT bi."businessId")', "count")
        .getRawOne<{ count: string }>(),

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
          COUNT(bs.id)::int as count,
          COALESCE(SUM(
            CASE WHEN billing.status = 'PAID' THEN billing.amount ELSE 0 END
          ), 0)::float as revenue
        FROM business_subscriptions bs
        INNER JOIN subscriptions s ON s.id = bs."subscriptionId"
        LEFT JOIN business_subscription_billings bsb
          ON bsb."businessSubscriptionId" = bs.id
        LEFT JOIN billings billing ON billing.id = bsb."billingId"
        WHERE bs."createdAt" BETWEEN $1 AND $2
          AND bs."deletedAt" IS NULL
        GROUP BY s.id, s.title, s.color
        ORDER BY count DESC
        `,
        [startDate, endDate],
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
        GROUP BY b.status
        ORDER BY count DESC
        `,
        [startDate, endDate],
      ) as Promise<
        Array<{
          status: string;
          count: string | number;
          amount: string | number;
        }>
      >,
    ]);

    return {
      dateRange: { from, to, isDefault },
      overview: {
        activeBusinesses: Number(activeBusinessesRow?.count ?? 0),
        totalBusinesses,
        activeSubscriptions,
        pendingBillings,
        paidRevenue: Number(paidRevenueRow?.total ?? 0),
        integratedBusinesses: Number(integratedBusinessesRow?.count ?? 0),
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
