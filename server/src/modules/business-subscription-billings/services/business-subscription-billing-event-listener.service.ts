import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  EBillingType,
  EScheduleFrequency,
  ESubscriptionBillingCurrency,
  ESubscriptionFrequency,
} from "@payback-billing/contracts";
import { ActionRegistryService } from "../../../common/actions";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";
import { ScheduleService } from "../../../common/schedule";
import { BillingsService } from "../../billings";
import { BusinessSubscriptionsService } from "../../business-subscriptions";
import type { BusinessSubscriptionEntity } from "../../business-subscriptions/entities";
import type { SubscriptionEntity } from "../../subscriptions/entities";
import { BusinessSubscriptionBillingsService } from "../business-subscription-billings.service";

export const PROCESS_BUSINESS_SUBSCRIPTION_BILLING =
  "process-business-subscription-billing";

/**
 * Payback/Vivast parity:
 * - Trial active → no invoice until trialEndsAt; first schedule fires then.
 * - No trial → create first invoice now (optional integration fee), then
 *   schedule recurring from the next period.
 * - Recurring runs never re-apply integration fee (first linked billing only).
 */
@Injectable()
export class BusinessSubscriptionBillingEventListener
  implements OnModuleInit
{
  private readonly logger = new Logger(
    BusinessSubscriptionBillingEventListener.name,
  );

  constructor(
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly businessSubscriptionBillings: BusinessSubscriptionBillingsService,
    private readonly billings: BillingsService,
    private readonly schedules: ScheduleService,
    private readonly actions: ActionRegistryService,
  ) {}

  onModuleInit() {
    this.actions.registerAction(PROCESS_BUSINESS_SUBSCRIPTION_BILLING, {
      description: "Process recurring business subscription billing",
      retryable: true,
      timeout: 30_000,
      handler: (data) =>
        this.handleProcessBusinessSubscriptionBilling(
          (data ?? {}) as {
            businessSubscriptionId?: string;
            businessId?: string;
            subscriptionId?: string;
            currentUserId?: string;
            includeIntegrationFee?: boolean;
          },
        ),
    });
  }

  @OnEvent("businesssubscription.cancelled")
  async onCancelled(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const n = await this.schedules.cancelActiveByEntityActions(
          payload.entityId,
          [PROCESS_BUSINESS_SUBSCRIPTION_BILLING],
        );
        this.logger.log(
          `Cancelled ${n} billing schedule(s) for ${payload.entityId}`,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed cancelling schedules for ${payload.entityId}: ${message}`,
        );
      }
    });
  }

  @OnEvent("businesssubscription.activated")
  async onActivated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.businessSubscriptions.get(payload.entityId);
        if (!row.selectedFrequency) {
          this.logger.log(
            `Subscription ${row.subscriptionId} has no frequency — skip schedule`,
          );
          return;
        }
        const currentUserId =
          typeof payload.data?.currentUserId === "string"
            ? payload.data.currentUserId
            : undefined;
        const includeIntegrationFee =
          payload.data?.includeIntegrationFee === true;
        await this.scheduleBusinessSubscriptionBilling(
          row,
          currentUserId,
          includeIntegrationFee,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed scheduling for ${payload.entityId}: ${message}`,
        );
      }
    });
  }

  private async scheduleBusinessSubscriptionBilling(
    businessSubscription: BusinessSubscriptionEntity,
    currentUserId?: string,
    includeIntegrationFee = false,
  ): Promise<void> {
    const subscription = businessSubscription.subscription;
    if (!subscription) return;

    const frequency =
      businessSubscription.selectedFrequency ?? ESubscriptionFrequency.MONTHLY;
    const timezone = businessSubscription.timezone ?? "UTC";
    const now = new Date();
    const trialEndsAt = businessSubscription.trialEndsAt
      ? new Date(businessSubscription.trialEndsAt)
      : null;
    const trialActive = Boolean(trialEndsAt && trialEndsAt.getTime() > now.getTime());

    let billingStartDate: Date;
    if (trialActive && trialEndsAt) {
      billingStartDate = trialEndsAt;
      this.logger.log(
        `Trial active for ${businessSubscription.id}; first billing at ${billingStartDate.toISOString()}`,
      );
    } else {
      // No trial — invoice immediately, then recur from next period.
      await this.createSubscriptionInvoice(businessSubscription, {
        includeIntegrationFee,
        recurring: false,
      });
      billingStartDate = this.calculateNextBillingDate(now, frequency);
    }

    const scheduleFrequency =
      this.mapSubscriptionFrequencyToScheduleFrequency(frequency);

    const monthDays = [billingStartDate.getUTCDate()];
    let months: number[] | undefined;
    if (scheduleFrequency === EScheduleFrequency.YEARLY) {
      months = [billingStartDate.getUTCMonth() + 1];
    }

    await this.schedules.createSchedule({
      title: `Business Subscription Billing - ${subscription.title}`,
      description: `Recurring billing for business subscription ${subscription.title}`,
      action: PROCESS_BUSINESS_SUBSCRIPTION_BILLING,
      entityId: businessSubscription.id,
      frequency: scheduleFrequency,
      monthDays,
      months,
      startDate: billingStartDate,
      nextRunDate: billingStartDate,
      timeOfDay: "00:00",
      timezone,
      retryOnFailure: true,
      data: {
        businessSubscriptionId: businessSubscription.id,
        businessId: businessSubscription.businessId,
        subscriptionId: subscription.id,
        frequency,
        lastBillingDate: billingStartDate.toISOString(),
        currentUserId,
        // First scheduled run may still be the initial charge (trial case).
        includeIntegrationFee: trialActive ? includeIntegrationFee : false,
      },
    });

    this.logger.log(
      `Scheduled recurring billing for ${subscription.title} from ${billingStartDate.toISOString()}`,
    );
  }

  private async handleProcessBusinessSubscriptionBilling(data: {
    businessSubscriptionId?: string;
    businessId?: string;
    subscriptionId?: string;
    currentUserId?: string;
    includeIntegrationFee?: boolean;
  }): Promise<void> {
    const businessSubscriptionId = data.businessSubscriptionId;
    if (!businessSubscriptionId) {
      throw new NotFoundException("businessSubscriptionId required");
    }

    const businessSubscription = await this.businessSubscriptions.get(
      businessSubscriptionId,
    );
    if (!businessSubscription.isActive) {
      this.logger.log(
        `Business subscription ${businessSubscriptionId} inactive — skip`,
      );
      return;
    }

    const prior = await this.businessSubscriptionBillings.list({
      businessSubscriptionId,
      page: 1,
      limit: 1,
    });
    const isFirstInvoice = prior.total === 0;

    await this.createSubscriptionInvoice(businessSubscription, {
      includeIntegrationFee:
        isFirstInvoice && data.includeIntegrationFee === true,
      recurring: !isFirstInvoice,
    });
  }

  private async createSubscriptionInvoice(
    businessSubscription: BusinessSubscriptionEntity,
    opts: { includeIntegrationFee: boolean; recurring: boolean },
  ): Promise<void> {
    const business = businessSubscription.business;
    const subscription = businessSubscription.subscription;
    if (!business?.userId || !subscription) {
      throw new NotFoundException("Business owner or subscription missing");
    }

    const frequency =
      businessSubscription.selectedFrequency ?? ESubscriptionFrequency.MONTHLY;
    const timezone = businessSubscription.timezone ?? "UTC";
    const amount = this.computeInvoiceAmount(
      subscription,
      frequency,
      opts.includeIntegrationFee,
    );
    if (amount <= 0) {
      this.logger.warn(
        `Invalid price for business subscription ${businessSubscription.id}`,
      );
      return;
    }

    const now = new Date();
    const due = new Date(now);
    due.setUTCDate(due.getUTCDate() + 7);

    const feeNote =
      opts.includeIntegrationFee && Number(subscription.integrationFee) > 0
        ? " (includes integration fee)"
        : "";
    const titleSuffix = opts.recurring ? " (Recurring)" : feeNote;

    const created = await this.billings.create({
      title: `Business Subscription Payment - ${subscription.title}${titleSuffix}`,
      description: opts.recurring
        ? `Recurring payment for ${subscription.title} subscription`
        : `Initial payment for ${subscription.title} subscription${feeNote}`,
      amount,
      taxRate: Number(subscription.taxRate) || 0,
      issueDate: now,
      dueDate: due,
      type: EBillingType.SALE_INVOICE,
      billingCurrency:
        subscription.billingCurrency ?? ESubscriptionBillingCurrency.USD,
      isCashable: true,
      recipientUserId: business.userId,
      saleType: subscription.saleType ?? "Services",
      uoM: subscription.uoM ?? "Numbers, pieces, units",
      hsCode: subscription.hsCode ?? "9807.0000",
      sroNo: subscription.sroNo,
      itemNo: subscription.itemNo,
      furtherTax: subscription.furtherTax,
      stWithheldAtSource: subscription.stWithheldAtSource,
    });

    await this.businessSubscriptionBillings.link({
      businessSubscriptionId: businessSubscription.id,
      billingId: created.id,
      selectedFrequency: frequency,
      timezone,
    });

    this.logger.log(
      `Created ${opts.recurring ? "recurring" : "initial"} billing ${created.id} for ${businessSubscription.id} amount=${amount}`,
    );
  }

  private computeInvoiceAmount(
    subscription: SubscriptionEntity,
    frequency: ESubscriptionFrequency,
    includeIntegrationFee: boolean,
  ): number {
    const price = Number(subscription.price) || 0;
    const discountPercentage = subscription.discountPercentage || 0;
    let amount = price;
    if (discountPercentage > 0) {
      amount = price * (1 - discountPercentage / 100);
    }
    if (
      frequency === ESubscriptionFrequency.YEARLY &&
      subscription.yearlyDiscount
    ) {
      amount -= amount * (subscription.yearlyDiscount / 100);
    }
    if (includeIntegrationFee) {
      const fee = Number(subscription.integrationFee) || 0;
      if (fee > 0) amount += fee;
    }
    return Math.round(amount * 100) / 100;
  }

  private calculateNextBillingDate(
    startDate: Date,
    frequency: ESubscriptionFrequency,
  ): Date {
    const next = new Date(startDate);
    if (frequency === ESubscriptionFrequency.YEARLY) {
      next.setUTCFullYear(next.getUTCFullYear() + 1);
    } else {
      next.setUTCMonth(next.getUTCMonth() + 1);
    }
    return next;
  }

  private mapSubscriptionFrequencyToScheduleFrequency(
    frequency: ESubscriptionFrequency,
  ): EScheduleFrequency {
    switch (frequency) {
      case ESubscriptionFrequency.YEARLY:
        return EScheduleFrequency.YEARLY;
      case ESubscriptionFrequency.MONTHLY:
      default:
        return EScheduleFrequency.MONTHLY;
    }
  }
}
