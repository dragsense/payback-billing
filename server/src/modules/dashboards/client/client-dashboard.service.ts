import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EResource,
  type IClientDashboardInvoice,
  type IClientDashboardStats,
  type IClientDashboardSubscription,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { buildEntityQuery } from "../../../common/query";
import { CLIENT_SUBSCRIPTION_BILLING_QUERY } from "../../client-subscription-billings/client-subscription-billings.service";
import { ClientSubscriptionBillingEntity } from "../../client-subscription-billings/entities";
import { CLIENT_SUBSCRIPTION_QUERY } from "../../client-subscriptions/client-subscriptions.service";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { CLIENT_QUERY } from "../../clients/clients.service";
import { ClientEntity } from "../../clients/entities";

@Injectable()
export class ClientDashboardService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.DASHBOARDS);
  }

  async getStats(): Promise<IClientDashboardStats> {
    const tenantId = RequestContext.get("tenantId");
    const userId = RequestContext.get("userId");
    if (!tenantId || !userId) {
      throw new ForbiddenException("Tenant context is required");
    }

    const clientQb = await buildEntityQuery(
      this.entityService.getRepository(ClientEntity),
      CLIENT_QUERY,
      { page: 1, limit: 1 },
      { access: [] },
    );
    const client = await clientQb
      .andWhere("client.userId = :userId", { userId })
      .getOne();
    if (!client) {
      return { subscription: null, outstandingBalance: 0, recentInvoices: [] };
    }

    const subscriptionsQb = await buildEntityQuery(
      this.entityService.getRepository(ClientSubscriptionEntity),
      CLIENT_SUBSCRIPTION_QUERY,
      {
        page: 1,
        limit: 1,
        clientId: client.id,
        _relations: ["clientSubscription"],
      },
      { access: [] },
    );
    const subscriptionRows = await subscriptionsQb
      .orderBy("clientSubscription.updatedAt", "DESC")
      .getMany();
    const current = subscriptionRows.find((row) => row.isActive) ?? subscriptionRows[0] ?? null;

    const now = Date.now();
    const subscription: IClientDashboardSubscription | null = current
      ? {
          id: current.id,
          planTitle: current.clientSubscription?.title ?? "—",
          isActive: current.isActive,
          isTrialActive: Boolean(
            current.trialEndsAt &&
              new Date(current.trialEndsAt).getTime() > now,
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
          billingFrequency: current.clientSubscription?.billingFrequency ?? null,
        }
      : null;

    let recentInvoices: IClientDashboardInvoice[] = [];
    let outstandingBalance = 0;

    const subscriptionIds = subscriptionRows.map((row) => row.id);
    if (subscriptionIds.length > 0) {
      const linksQb = await buildEntityQuery(
        this.entityService.getRepository(ClientSubscriptionBillingEntity),
        CLIENT_SUBSCRIPTION_BILLING_QUERY,
        { page: 1, limit: 5, _relations: ["billing"] },
        { access: [] },
      );
      const links = await linksQb
        .andWhere(
          "clientSubscriptionBilling.clientSubscriptionId IN (:...ids)",
          { ids: subscriptionIds },
        )
        .take(5)
        .getMany();
      recentInvoices = links
        .filter((link) => link.billing)
        .map((link) => ({
          id: link.billing.id,
          title: link.billing.title,
          amount: Number(link.billing.amount),
          status: link.billing.status,
          issueDate: link.billing.issueDate.toISOString(),
          dueDate: link.billing.dueDate.toISOString(),
        }));

      const pendingQb = await buildEntityQuery(
        this.entityService.getRepository(ClientSubscriptionBillingEntity),
        CLIENT_SUBSCRIPTION_BILLING_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      );
      const pendingRow = await pendingQb
        .innerJoin("clientSubscriptionBilling.billing", "billing")
        .andWhere(
          "clientSubscriptionBilling.clientSubscriptionId IN (:...ids)",
          { ids: subscriptionIds },
        )
        .andWhere("billing.status IN (:...statuses)", {
          statuses: [
            EBillingStatus.PENDING,
            EBillingStatus.OVERDUE,
            EBillingStatus.PARTIALLY_PAID,
          ],
        })
        .select(
          "COALESCE(SUM(billing.amount - COALESCE(billing.paidAmount, 0)), 0)",
          "total",
        )
        .getRawOne<{ total: string }>();
      outstandingBalance = Number(pendingRow?.total ?? 0);
    }

    return { subscription, outstandingBalance, recentInvoices };
  }
}
