import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { In, IsNull } from "typeorm";
import {
  EBillingStatus,
  EBusinessStatus,
  EResource,
  ESubscriptionAssignmentStatus,
  type IOwnerDashboardStats,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { BusinessEntity } from "../../../common/base/business";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { BusinessSubscriptionEntity } from "../../business-subscriptions/entities";

/** Statuses that still have money owed on them. */
const UNSETTLED = [
  EBillingStatus.PENDING,
  EBillingStatus.PARTIALLY_PAID,
  EBillingStatus.OVERDUE,
];

@Injectable()
export class OwnerDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.DASHBOARDS);
  }

  /**
   * Everything is keyed on the signed-in owner, not on a tenant: an owner
   * carries no tenant and may hold several businesses, so the rows are found
   * by `businesses.userId` and by the companies the owner is billed through.
   */
  async getStats(): Promise<IOwnerDashboardStats> {
    const userId = RequestContext.get("userId");
    if (!userId) {
      throw new ForbiddenException("A signed-in owner is required");
    }

    const rows = await this.entityService.getRepository(BusinessEntity).find({
      where: { userId, deletedAt: IsNull() },
      order: { createdAt: "ASC" },
    });

    const [plans, billing] = await Promise.all([
      this.activePlanTitles(rows.map((row) => row.id)),
      this.billingSummary(userId),
    ]);

    const businesses = rows.map((row) => ({
      id: row.id,
      name: row.name,
      domain: row.domain ?? null,
      tenantId: row.tenantId ?? "",
      status: row.status,
      planTitle: plans.get(row.id) ?? null,
      createdAt: row.createdAt.toISOString(),
    }));

    const active = businesses.filter(
      (business) => business.status === EBusinessStatus.ACTIVE,
    ).length;

    return {
      overview: {
        totalBusinesses: businesses.length,
        activeBusinesses: active,
        suspendedBusinesses: businesses.length - active,
        subscribedBusinesses: plans.size,
      },
      billing,
      businesses,
    };
  }

  /** business id → title of its active plan (absent when it has none). */
  private async activePlanTitles(
    businessIds: string[],
  ): Promise<Map<string, string>> {
    if (!businessIds.length) return new Map();
    const rows = await this.entityService
      .getRepository(BusinessSubscriptionEntity)
      .find({
        where: {
          businessId: In(businessIds),
          status: ESubscriptionAssignmentStatus.ACTIVE,
          deletedAt: IsNull(),
        },
      });
    return new Map(
      rows.map((row) => [row.businessId, row.subscription?.title ?? ""]),
    );
  }

  /** Invoices raised against the owner's companies, by status and currency. */
  private async billingSummary(
    userId: string,
  ): Promise<IOwnerDashboardStats["billing"]> {
    const rows = await this.entityService
      .getRepository(BillingEntity)
      .createQueryBuilder("billing")
      .innerJoin("billing.company", "company")
      .where("company.userId = :userId", { userId })
      .andWhere("billing.deletedAt IS NULL")
      .select("billing.status", "status")
      .addSelect("billing.billingCurrency", "currency")
      .addSelect("COUNT(*)", "count")
      .addSelect(
        'COALESCE(SUM(billing.amount - COALESCE(billing."paidAmount", 0)), 0)',
        "owed",
      )
      .groupBy("billing.status")
      .addGroupBy("billing.billingCurrency")
      .getRawMany<{
        status: EBillingStatus;
        currency: string;
        count: string;
        owed: string;
      }>();

    const countOf = (...statuses: EBillingStatus[]) =>
      rows
        .filter((row) => statuses.includes(row.status))
        .reduce((sum, row) => sum + Number(row.count), 0);

    const owedByCurrency = new Map<string, number>();
    for (const row of rows) {
      if (!UNSETTLED.includes(row.status)) continue;
      owedByCurrency.set(
        row.currency,
        (owedByCurrency.get(row.currency) ?? 0) + Number(row.owed),
      );
    }

    return {
      pending: countOf(EBillingStatus.PENDING, EBillingStatus.PARTIALLY_PAID),
      overdue: countOf(EBillingStatus.OVERDUE),
      paid: countOf(EBillingStatus.PAID),
      outstanding: [...owedByCurrency]
        .filter(([, amount]) => amount > 0)
        .map(([currency, amount]) => ({ currency, amount })),
    };
  }
}
