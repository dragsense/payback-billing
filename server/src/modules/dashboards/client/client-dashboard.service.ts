import { ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EResource,
  type IClientDashboardStats,
  type IClientDashboardSubscription,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BillingEntity } from "../../billings/entities";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";
import { ClientEntity } from "../../clients/entities";

const OUTSTANDING = [
  EBillingStatus.PENDING,
  EBillingStatus.OVERDUE,
  EBillingStatus.PARTIALLY_PAID,
];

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

    const client = await this.entityService
      .getRepository(ClientEntity)
      .findOne({ where: { userId } });
    if (!client) {
      return { subscription: null, outstandingBalance: 0, recentInvoices: [] };
    }

    const current = await this.entityService
      .getRepository(ClientSubscriptionEntity)
      .findOne({
        where: { clientId: client.id, status: ESubscriptionAssignmentStatus.ACTIVE },
        relations: ["clientSubscription"],
      });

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
    const pendingRow = await billings
      .createQueryBuilder("billing")
      .leftJoin("billing.company", "company")
      .where("company.userId = :userId", { userId })
      .andWhere("billing.status IN (:...statuses)", { statuses: OUTSTANDING })
      .select(
        "COALESCE(SUM(billing.amount - COALESCE(billing.paidAmount, 0)), 0)",
        "total",
      )
      .getRawOne<{ total: string }>();

    return {
      subscription,
      outstandingBalance: Number(pendingRow?.total ?? 0),
      recentInvoices: recent.map((billing) => ({
        id: billing.id,
        title: billing.title,
        amount: Number(billing.amount),
        status: billing.status,
        issueDate: new Date(billing.issueDate).toISOString(),
        dueDate: new Date(billing.dueDate).toISOString(),
      })),
    };
  }
}
