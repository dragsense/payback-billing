import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EResource,
  billingDisplayStatus,
  type IClientDashboardStats,
  type IClientDashboardSubscription,
  ESubscriptionAssignmentStatus,
  EPermissionAction,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BillingEntity } from "../../billings/entities";
import { billingPaymentSql } from "../../billings/lib/payment-sql";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { ClientEntity } from "../../clients/entities";

@Injectable()
export class ClientDashboardService implements OnModuleInit {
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

  async getStats(): Promise<IClientDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    const userId = RequestContext.get("userId");
    if (!tenantId || !userId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const client = await this.entityService
      .getRepository(ClientEntity)
      .findOne({ where: { userId } });
    if (!client) {
      return {
        clientId: null,
        canCancelSubscription: false,
        subscription: null,
        activeSubscriptions: 0,
        outstandingBalance: 0,
        outstandingByCurrency: [],
        upcomingRenewals: [],
        recentInvoices: [],
      };
    }

    // A client may hold several active plans; the dashboard shows the latest.
    const [current, activeSubscriptions] = await Promise.all([
      this.entityService.getRepository(ClientSubscriptionEntity).findOne({
        where: {
          clientId: client.id,
          status: ESubscriptionAssignmentStatus.ACTIVE,
        },
        relations: ["clientSubscription"],
        order: { createdAt: "DESC" },
      }),
      this.entityService.getRepository(ClientSubscriptionEntity).count({
        where: {
          clientId: client.id,
          status: ESubscriptionAssignmentStatus.ACTIVE,
        },
      }),
    ]);

    // Only this client's plans — keyed on their own client id, never a
    // tenant-wide list. Plans with no renewal date sort last.
    const renewals = await this.entityService
      .getRepository(ClientSubscriptionEntity)
      .createQueryBuilder("assignment")
      .leftJoinAndSelect("assignment.clientSubscription", "plan")
      .where("assignment.clientId = :clientId", { clientId: client.id })
      .andWhere("assignment.status = :status", {
        status: ESubscriptionAssignmentStatus.ACTIVE,
      })
      .andWhere("assignment.deletedAt IS NULL")
      .orderBy("assignment.accessUntil", "ASC", "NULLS LAST")
      .take(5)
      .getMany();

    const subscription: IClientDashboardSubscription | null = current
      ? {
          id: current.id,
          planTitle: current.clientSubscription?.title ?? "—",
          status: current.status,
          isTrialActive: Boolean(
            current.trialEndsAt &&
              new Date(current.trialEndsAt).getTime() > Date.now(),
          ),
          trialEndsAt: current.trialEndsAt
            ? new Date(current.trialEndsAt).toISOString()
            : null,
          accessUntil: current.accessUntil
            ? new Date(current.accessUntil).toISOString()
            : null,
          price:
            current.clientSubscription?.price != null
              ? Number(current.clientSubscription.price)
              : null,
          billingCurrency: current.clientSubscription?.billingCurrency ?? null,
          billingFrequency: current.clientSubscription?.billingFrequency ?? null,
        }
      : null;

    const billings = this.entityService.getRepository(BillingEntity);
    // Billings name a company, and a client may own several, so both reads
    // scope by "companies owned by this user" rather than a single id.
    const recent = await billings.find({
      where: { company: { userId } },
      order: { createdAt: "DESC" },
      take: 5,
    });
    const pendingRows = await billings
      .createQueryBuilder("billing")
      .leftJoin("billing.company", "company")
      .where("company.userId = :userId", { userId })
      .andWhere(billingPaymentSql("billing").owing)
      .andWhere("billing.status <> :failed", { failed: EBillingStatus.FAILED })
      .select("billing.billingCurrency", "currency")
      .addSelect(
        "COALESCE(SUM(billing.amount - COALESCE(billing.paidAmount, 0)), 0)",
        "total",
      )
      .groupBy("billing.billingCurrency")
      .getRawMany<{ currency: string; total: string }>();
    const outstandingByCurrency = pendingRows
      .map((row) => ({ currency: row.currency, amount: Number(row.total) }))
      .filter((row) => row.amount > 0);

    return {
      clientId: client.id,
      canCancelSubscription: client.portalAccess && client.canCancelSubscription,
      subscription,
      activeSubscriptions,
      // Kept for older clients of this endpoint; it mixes currencies, so the
      // dashboard reads `outstandingByCurrency` instead.
      outstandingBalance: outstandingByCurrency.reduce(
        (sum, row) => sum + row.amount,
        0,
      ),
      outstandingByCurrency,
      upcomingRenewals: renewals.map((row) => ({
        id: row.id,
        planTitle: row.clientSubscription?.title ?? "—",
        accessUntil: row.accessUntil
          ? new Date(row.accessUntil).toISOString()
          : null,
        price:
          row.clientSubscription?.price != null
            ? Number(row.clientSubscription.price)
            : null,
        billingCurrency: row.clientSubscription?.billingCurrency ?? null,
      })),
      recentInvoices: recent.map((billing) => ({
        id: billing.id,
        title: billing.title,
        amount: Number(billing.amount),
        billingCurrency: billing.billingCurrency ?? null,
        status: billingDisplayStatus(billing),
        issueDate: new Date(billing.issueDate).toISOString(),
        dueDate: new Date(billing.dueDate).toISOString(),
      })),
    };
  }
}
