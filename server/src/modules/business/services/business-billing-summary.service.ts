import { Injectable } from "@nestjs/common";
import { EBillingStatus } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { buildEntityQuery } from "../../../common/query";
import { BUSINESS_SUBSCRIPTION_BILLING_QUERY } from "../../business-subscription-billings/business-subscription-billings.service";
import { BusinessSubscriptionBillingEntity } from "../../business-subscription-billings/entities";
import { BUSINESS_SUBSCRIPTION_QUERY } from "../../business-subscriptions/business-subscriptions.service";
import { BusinessSubscriptionEntity } from "../../business-subscriptions/entities";

export type IBusinessBillingSummarySubscription = {
  id: string;
  planTitle: string;
  isActive: boolean;
  trialEndsAt: string | null;
  accessUntil: string | null;
  price: number | null;
};

export type IBusinessBillingSummaryBilling = {
  id: string;
  title: string;
  amount: number;
  status: EBillingStatus;
  issueDate: string;
  dueDate: string;
};

export type IBusinessBillingSummary = {
  subscription: IBusinessBillingSummarySubscription | null;
  outstandingBalance: number;
  recentBillings: IBusinessBillingSummaryBilling[];
};

/**
 * What a business owes the platform — mirrors `ClientDashboardService`'s
 * outstanding-balance query, but scoped by an explicit `businessId` (for the
 * platform-owner/super-admin-facing business detail page) rather than the
 * calling user's own client row.
 */
@Injectable()
export class BusinessBillingSummaryService {
  constructor(private readonly entityService: EntityService) {}

  async getSummary(businessId: string): Promise<IBusinessBillingSummary> {
    const subscriptionsQb = await buildEntityQuery(
      this.entityService.getRepository(BusinessSubscriptionEntity),
      BUSINESS_SUBSCRIPTION_QUERY,
      { page: 1, limit: 1, businessId, _relations: ["subscription"] },
      { access: [] },
    );
    const subscriptionRows = await subscriptionsQb
      .orderBy("businessSubscription.updatedAt", "DESC")
      .getMany();
    const current =
      subscriptionRows.find((row) => row.isActive) ?? subscriptionRows[0] ?? null;

    const subscription: IBusinessBillingSummarySubscription | null = current
      ? {
          id: current.id,
          planTitle: current.subscription?.title ?? "—",
          isActive: current.isActive,
          trialEndsAt: current.trialEndsAt
            ? new Date(current.trialEndsAt).toISOString()
            : null,
          accessUntil: current.accessUntil
            ? new Date(current.accessUntil).toISOString()
            : null,
          price:
            current.subscription?.price != null
              ? Number(current.subscription.price)
              : null,
        }
      : null;

    let recentBillings: IBusinessBillingSummaryBilling[] = [];
    let outstandingBalance = 0;

    const subscriptionIds = subscriptionRows.map((row) => row.id);
    if (subscriptionIds.length > 0) {
      const linksQb = await buildEntityQuery(
        this.entityService.getRepository(BusinessSubscriptionBillingEntity),
        BUSINESS_SUBSCRIPTION_BILLING_QUERY,
        { page: 1, limit: 5, _relations: ["billing"] },
        { access: [] },
      );
      const links = await linksQb
        .andWhere(
          "businessSubscriptionBilling.businessSubscriptionId IN (:...ids)",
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
        this.entityService.getRepository(BusinessSubscriptionBillingEntity),
        BUSINESS_SUBSCRIPTION_BILLING_QUERY,
        { page: 1, limit: 1 },
        { access: [] },
      );
      const pendingRow = await pendingQb
        .innerJoin("businessSubscriptionBilling.billing", "billing")
        .andWhere(
          "businessSubscriptionBilling.businessSubscriptionId IN (:...ids)",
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
