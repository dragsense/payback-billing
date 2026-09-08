import { Injectable } from "@nestjs/common";
import { EBillingStatus } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { buildEntityQuery } from "../../../common/query";
import { CLIENT_SUBSCRIPTION_BILLING_QUERY } from "../../client-subscription-billings/client-subscription-billings.service";
import { ClientSubscriptionBillingEntity } from "../../client-subscription-billings/entities";
import { CLIENT_SUBSCRIPTION_QUERY } from "../../client-subscriptions/client-subscriptions.service";
import { ClientSubscriptionEntity } from "../../client-subscriptions/entities";

export type IClientBillingSummarySubscription = {
  id: string;
  planTitle: string;
  isActive: boolean;
  trialEndsAt: string | null;
  accessUntil: string | null;
  price: number | null;
};

export type IClientBillingSummaryBilling = {
  id: string;
  title: string;
  amount: number;
  status: EBillingStatus;
  issueDate: string;
  dueDate: string;
};

export type IClientBillingSummary = {
  subscription: IClientBillingSummarySubscription | null;
  outstandingBalance: number;
  recentBillings: IClientBillingSummaryBilling[];
};

/**
 * What a client owes the business — same query shape as
 * `ClientDashboardService`, but scoped by an explicit `clientId` (for the
 * business admin-facing client detail page) rather than the calling user's
 * own client row. Kept separate from `ClientDashboardService` rather than
 * shared, so neither side needs to change when the other does.
 */
@Injectable()
export class ClientBillingSummaryService {
  constructor(private readonly entityService: EntityService) {}

  async getSummary(clientId: string): Promise<IClientBillingSummary> {
    const subscriptionsQb = await buildEntityQuery(
      this.entityService.getRepository(ClientSubscriptionEntity),
      CLIENT_SUBSCRIPTION_QUERY,
      { page: 1, limit: 1, clientId, _relations: ["clientSubscription"] },
      { access: [] },
    );
    const subscriptionRows = await subscriptionsQb
      .orderBy("clientSubscription.updatedAt", "DESC")
      .getMany();
    const current =
      subscriptionRows.find((row) => row.isActive) ?? subscriptionRows[0] ?? null;

    const subscription: IClientBillingSummarySubscription | null = current
      ? {
          id: current.id,
          planTitle: current.clientSubscription?.title ?? "—",
          isActive: current.isActive,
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
        }
      : null;

    let recentBillings: IClientBillingSummaryBilling[] = [];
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
      recentBillings = links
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

    return { subscription, outstandingBalance, recentBillings };
  }
}
