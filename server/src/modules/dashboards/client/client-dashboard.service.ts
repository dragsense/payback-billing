import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  EBillingStatus,
  EResource,
  type IClientDashboardInvoice,
  type IClientDashboardStats,
  type IClientDashboardSubscription,
} from "@payback-billing/contracts";
import { In, IsNull, Repository } from "typeorm";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { ClientEntity } from "../../clients/entities";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { ClientSubscriptionBillingEntity } from "../../client-subscription-billings/entities";

@Injectable()
export class ClientDashboardService implements OnModuleInit {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    @InjectRepository(ClientSubscriptionEntity)
    private readonly clientSubscriptions: Repository<ClientSubscriptionEntity>,
    @InjectRepository(ClientSubscriptionBillingEntity)
    private readonly subscriptionBillings: Repository<ClientSubscriptionBillingEntity>,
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

    const client = await this.clients.findOne({
      where: { tenantId, userId, deletedAt: IsNull() },
    });
    if (!client) {
      return { subscription: null, outstandingBalance: 0, recentInvoices: [] };
    }

    const subscriptionRows = await this.clientSubscriptions.find({
      where: { tenantId, clientId: client.id, deletedAt: IsNull() },
      order: { updatedAt: "DESC" },
      relations: ["clientSubscription"],
    });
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
      const links = await this.subscriptionBillings.find({
        where: {
          clientClientSubscriptionId: In(subscriptionIds),
          deletedAt: IsNull(),
        },
        relations: ["billing"],
        order: { createdAt: "DESC" },
        take: 5,
      });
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

      const pendingRow = await this.subscriptionBillings
        .createQueryBuilder("link")
        .innerJoin("link.billing", "billing")
        .where("link.clientClientSubscriptionId IN (:...ids)", {
          ids: subscriptionIds,
        })
        .andWhere("link.deletedAt IS NULL")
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
