import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { In, IsNull } from "typeorm";
import {
  EBillingStatus,
  EBusinessStatus,
  EResource,
  ESubscriptionAssignmentStatus,
  type IOwnerDashboardStats,
  EPermissionAction,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { BusinessEntity } from "../../../common/base/business";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BillingEntity } from "../../billings/entities/billing.entity";
import { billingPaymentSql } from "../../billings/lib/payment-sql";
import { BusinessIntegrationEntity } from "../../business-integrations/entities/business-integration.entity";
import { BusinessSubscriptionEntity } from "../../business-subscriptions/entities";

/** Where an invoice stands on its money — worked out, never stored. */
const PAYMENT = billingPaymentSql("billing");
const BUCKET = `CASE
  WHEN NOT ${PAYMENT.stands} THEN 'DEAD'
  WHEN ${PAYMENT.paid} THEN 'PAID'
  WHEN ${PAYMENT.overdue} THEN 'OVERDUE'
  WHEN ${PAYMENT.partial} THEN 'PARTIAL'
  ELSE 'PENDING'
END`;

/** Buckets that still have money owed on them. */
const UNSETTLED = ["PENDING", "PARTIAL", "OVERDUE"];

@Injectable()
export class OwnerDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    // A dashboard is only ever read — there is nothing to create or edit.
    await this.permissions.ensureResource(EResource.DASHBOARDS, {
      actions: [EPermissionAction.READ],
    });
  }

  /**
   * Everything is keyed on the signed-in owner, not on a tenant: an owner
   * sits in the platform's tenant and may hold several businesses, so the rows are found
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

    const businessIds = rows.map((row) => row.id);
    const [plans, billing, integrations] = await Promise.all([
      this.activePlanTitles(businessIds),
      this.billingSummary(userId),
      this.integrationSummary(businessIds),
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
      integrations,
      businesses,
    };
  }

  /** How many integrations are switched on, and how many have a production token saved (the sandbox token does not count). */
  private async integrationSummary(
    businessIds: string[],
  ): Promise<IOwnerDashboardStats["integrations"]> {
    if (!businessIds.length) return { enabled: 0, configured: 0 };
    const row = await this.entityService
      .getRepository(BusinessIntegrationEntity)
      .createQueryBuilder("integration")
      .where("integration.businessId IN (:...businessIds)", { businessIds })
      .andWhere("integration.deletedAt IS NULL")
      .select('COUNT(*) FILTER (WHERE integration."isEnabled")', "enabled")
      .addSelect(
        "COUNT(*) FILTER (WHERE integration.token IS NOT NULL AND integration.token <> '')",
        "configured",
      )
      .getRawOne<{ enabled: string; configured: string }>();
    return {
      enabled: Number(row?.enabled ?? 0),
      configured: Number(row?.configured ?? 0),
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
      .select(BUCKET, "status")
      .addSelect("billing.billingCurrency", "currency")
      .addSelect("COUNT(*)", "count")
      .addSelect(
        'COALESCE(SUM(billing.amount - COALESCE(billing."paidAmount", 0)), 0)',
        "owed",
      )
      .groupBy(BUCKET)
      .addGroupBy("billing.billingCurrency")
      .getRawMany<{
        status: string;
        currency: string;
        count: string;
        owed: string;
      }>();

    const countOf = (...statuses: string[]) =>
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
      pending: countOf("PENDING", "PARTIAL"),
      overdue: countOf("OVERDUE"),
      paid: countOf("PAID"),
      outstanding: [...owedByCurrency]
        .filter(([, amount]) => amount > 0)
        .map(([currency, amount]) => ({ currency, amount })),
    };
  }
}
