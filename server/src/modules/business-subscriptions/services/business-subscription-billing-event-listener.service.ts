import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  EBillingType,
  EIntegrationType,
  EScheduleFrequency,
  EScheduleTargetType,
  ESubscriptionBillingCurrency,
  ESubscriptionFrequency,
  ESubscriptionAssignmentStatus,
} from "@payback-billing/contracts";
import { ActionRegistryService } from "../../../common/actions";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";
import { ScheduleService } from "../../../common/schedule";
import { BillingsService } from "../../billings";
import { CompaniesService } from "../../companies";
import {
  EntityService,
  type IBoundEntityService,
} from "../../../common/database";
import {
  BusinessSubscriptionsService,
  PROCESS_BUSINESS_SUBSCRIPTION_BILLING,
} from "../business-subscriptions.service";
import {
  BusinessSubscriptionBillingEntity,
  type BusinessSubscriptionEntity,
} from "../entities";
import type { SubscriptionEntity } from "../../subscriptions/entities";

export { PROCESS_BUSINESS_SUBSCRIPTION_BILLING };

/**
 * Payback/Vivast parity:
 * - Trial active → no invoice until trialEndsAt; first schedule fires then.
 * - No trial → create first invoice now (optional integration fee), then
 *   schedule recurring from the next period.
 * - Recurring runs never re-apply integration fee (first linked billing only).
 * - Every successful invoice sets `accessUntil` (the paid-through date) on
 *   the subscription row, so a later cancel still allows access until then.
 * - On upgrade, unused paid time on the old plan is credited against the
 *   new plan's first invoice, and the recurring schedule is replaced.
 */
@Injectable()
export class BusinessSubscriptionBillingEventListener
  implements OnModuleInit
{
  private readonly logger = new Logger(
    BusinessSubscriptionBillingEventListener.name,
  );
  private readonly links: IBoundEntityService<BusinessSubscriptionBillingEntity>;

  constructor(
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly entityService: EntityService,
    private readonly billings: BillingsService,
    private readonly companies: CompaniesService,
    private readonly schedules: ScheduleService,
    private readonly actions: ActionRegistryService,
  ) {
    this.links = entityService.bind(BusinessSubscriptionBillingEntity, {
      alias: "businessSubscriptionBilling",
      searchable: [],
      sortable: ["createdAt"],
      defaultSort: { field: "createdAt", order: "DESC" },
      filters: {},
    });
  }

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
    await this.cancelSchedules(payload);
  }

  @OnEvent("businesssubscription.suspended")
  async onSuspended(payload: EventPayload): Promise<void> {
    await this.cancelSchedules(payload);
  }

  @OnEvent("businesssubscription.expired")
  async onExpired(payload: EventPayload): Promise<void> {
    await this.cancelSchedules(payload);
  }

  private async cancelSchedules(payload: EventPayload): Promise<void> {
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

  /**
   * Unused paid time on the old plan (`oldAccessUntil`) is credited against
   * the new plan's first invoice. Any existing billing schedule (tied to the
   * old plan's cadence) is cancelled and replaced with one for the new plan.
   */
  @OnEvent("businesssubscription.upgraded")
  async onUpgraded(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.businessSubscriptions.get(payload.entityId);
        const frequency = row.selectedFrequency;
        if (!frequency) {
          this.logger.log(
            `Business subscription ${row.id} has no frequency — skip schedule`,
          );
          return;
        }

        await this.schedules.cancelActiveByEntityActions(payload.entityId, [
          PROCESS_BUSINESS_SUBSCRIPTION_BILLING,
        ]);

        const currentUserId =
          typeof payload.data?.currentUserId === "string"
            ? payload.data.currentUserId
            : undefined;
        const includeIntegrationFee =
          payload.data?.includeIntegrationFee === true;
        const oldPrice = Number(payload.data?.oldPrice) || 0;
        const oldFrequency = payload.data?.oldFrequency as
          | ESubscriptionFrequency
          | undefined;
        const oldAccessUntil =
          typeof payload.data?.oldAccessUntil === "string"
            ? new Date(payload.data.oldAccessUntil)
            : null;

        const now = new Date();
        const credit = this.computeUpgradeCredit(
          oldPrice,
          oldFrequency,
          oldAccessUntil,
          now,
        );

        await this.createSubscriptionInvoice(row, {
          includeIntegrationFee,
          recurring: false,
          creditAmount: credit,
        });

        const billingStartDate = this.calculateNextBillingDate(now, frequency);
        await this.scheduleRecurringBilling(
          row,
          frequency,
          billingStartDate,
          currentUserId,
          false,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed processing upgrade billing for ${payload.entityId}: ${message}`,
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
    const now = new Date();
    const trialEndsAt = businessSubscription.trialEndsAt
      ? new Date(businessSubscription.trialEndsAt)
      : null;
    const trialActive = Boolean(trialEndsAt && trialEndsAt.getTime() > now.getTime());

    // Reactivated with paid time left (cancelled before `accessUntil`): that
    // time is already paid for, so the first charge waits until it runs out.
    const paidUntil = businessSubscription.accessUntil
      ? new Date(businessSubscription.accessUntil)
      : null;
    const deferTo =
      trialActive && trialEndsAt
        ? trialEndsAt
        : paidUntil && paidUntil.getTime() > now.getTime()
          ? paidUntil
          : null;

    let billingStartDate: Date;
    if (deferTo) {
      billingStartDate = deferTo;
      this.logger.log(
        `${trialActive ? "Trial active" : "Paid time left"} for ${businessSubscription.id}; first billing at ${billingStartDate.toISOString()}`,
      );
    } else {
      // No trial — invoice immediately, then recur from next period.
      await this.createSubscriptionInvoice(businessSubscription, {
        includeIntegrationFee,
        recurring: false,
      });
      billingStartDate = this.calculateNextBillingDate(now, frequency);
    }

    await this.scheduleRecurringBilling(
      businessSubscription,
      frequency,
      billingStartDate,
      currentUserId,
      // First scheduled run may still be the initial charge (deferred case).
      deferTo ? includeIntegrationFee : false,
    );
  }

  private async scheduleRecurringBilling(
    businessSubscription: BusinessSubscriptionEntity,
    frequency: ESubscriptionFrequency,
    billingStartDate: Date,
    currentUserId: string | undefined,
    includeIntegrationFee: boolean,
  ): Promise<void> {
    const subscription = businessSubscription.subscription;
    if (!subscription) return;
    const timezone = businessSubscription.timezone ?? "UTC";
    const businessName = businessSubscription.business?.name;

    const scheduleFrequency =
      this.mapSubscriptionFrequencyToScheduleFrequency(frequency);

    const monthDays = [billingStartDate.getUTCDate()];
    let months: number[] | undefined;
    if (scheduleFrequency === EScheduleFrequency.YEARLY) {
      months = [billingStartDate.getUTCMonth() + 1];
    }

    await this.schedules.createSchedule({
      // Business name in the title so a schedule row is identifiable on its own.
      title: businessName
        ? `Business Subscription Billing - ${businessName} - ${subscription.title}`
        : `Business Subscription Billing - ${subscription.title}`,
      description: businessName
        ? `Recurring billing for ${businessName} on ${subscription.title}`
        : `Recurring billing for business subscription ${subscription.title}`,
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
        // Names alongside the ids, so the schedules screen can say which
        // business and plan a run belongs to without another lookup.
        targetType: EScheduleTargetType.BUSINESS,
        targetName: businessName,
        subscriptionName: subscription.title,
        frequency,
        lastBillingDate: billingStartDate.toISOString(),
        currentUserId,
        includeIntegrationFee,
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
    if (businessSubscription.status !== ESubscriptionAssignmentStatus.ACTIVE) {
      this.logger.log(
        `Business subscription ${businessSubscriptionId} inactive — skip`,
      );
      return;
    }

    const isFirstInvoice = !(await this.links.get(
      { businessSubscriptionId },
      { access: [] },
    ));

    await this.createSubscriptionInvoice(businessSubscription, {
      includeIntegrationFee:
        isFirstInvoice && data.includeIntegrationFee === true,
      recurring: !isFirstInvoice,
    });
  }

  private async createSubscriptionInvoice(
    businessSubscription: BusinessSubscriptionEntity,
    opts: {
      includeIntegrationFee: boolean;
      recurring: boolean;
      /** Prorated credit from an upgrade's unused old-plan time. */
      creditAmount?: number;
    },
  ): Promise<void> {
    const business = businessSubscription.business;
    const subscription = businessSubscription.subscription;
    if (!business?.userId || !subscription) {
      throw new NotFoundException("Business owner or subscription missing");
    }

    const frequency =
      businessSubscription.selectedFrequency ?? ESubscriptionFrequency.MONTHLY;
    const timezone = businessSubscription.timezone ?? "UTC";
    const credit = opts.creditAmount ?? 0;
    let amount = this.computeInvoiceAmount(
      subscription,
      frequency,
      opts.includeIntegrationFee,
    );
    if (credit > 0) {
      amount = Math.max(0, Math.round((amount - credit) * 100) / 100);
    }
    if (amount <= 0) {
      this.logger.warn(
        credit > 0
          ? `Upgrade credit covers the full amount for business subscription ${businessSubscription.id} — no invoice created`
          : `Invalid price for business subscription ${businessSubscription.id}`,
      );
      await this.businessSubscriptions.updateAccessUntil(
        businessSubscription.id,
        this.calculateNextBillingDate(new Date(), frequency),
      );
      return;
    }

    // Billings name a company: the business's own, linked by business id.
    // Skip rather than throw — a missing company is a setup gap.
    const company = await this.companies.findForBusiness(business.id);
    if (!company) {
      this.logger.warn(
        `Business subscription ${businessSubscription.id}: business has no company — no invoice created`,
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
    const creditNote = credit > 0 ? ` (upgrade, credited ${credit.toFixed(2)})` : "";
    const titleSuffix = opts.recurring ? " (Recurring)" : `${feeNote}${creditNote}`;

    const billingCurrency =
      subscription.billingCurrency ?? ESubscriptionBillingCurrency.USD;
    const enabled = await this.billings.listEnabledIntegrations();
    // Any enabled tax integration makes every subscription line taxable.
    const isTaxable = enabled.length > 0;

    const created = await this.billings.create({
      title: `Business Subscription Payment - ${subscription.title}${titleSuffix}`,
      description: opts.recurring
        ? `Recurring payment for ${subscription.title} subscription`
        : `Initial payment for ${subscription.title} subscription${feeNote}${creditNote}`,
      lineItems: this.buildLineItems(subscription, frequency, {
        ...opts,
        credit,
      }).map((item) => ({ ...item, isTaxable })),
      taxRate: Number(subscription.taxRate) || 0,
      issueDate: now,
      dueDate: due,
      type: EBillingType.SALE_INVOICE,
      billingCurrency,
      companyId: company.id,
      saleType: subscription.saleType ?? "Services",
      uoM: subscription.uoM ?? "Numbers, pieces, units",
      hsCode: subscription.hsCode ?? "9807.0000",
      sroNo: subscription.sroNo,
      itemNo: subscription.itemNo,
      furtherTax: subscription.furtherTax,
      stWithheldAtSource: subscription.stWithheldAtSource,
      extraTax: subscription.extraTax,
      fedPayable: subscription.fedPayable,
      // Where the invoice is filed is the plan's own setting. The platform is
      // the seller here, so these are its authorities; none ticked files
      // nowhere. Only those filed in the invoice's own currency — it is raised
      // unattended, with no one to give a conversion rate.
      integrationTypes: (Array.isArray(subscription.settings?.integrationTypes)
        ? subscription.settings.integrationTypes
        : []
      ).filter((type): type is EIntegrationType =>
        enabled.some(
          (option) => option.type === type && option.currency === billingCurrency,
        ),
      ),
    });

    await this.links.create({
      businessSubscriptionId: businessSubscription.id,
      billingId: created.id,
      selectedFrequency: frequency,
      timezone: timezone ?? null,
      initiatedAt: new Date(),
    });

    await this.businessSubscriptions.updateAccessUntil(
      businessSubscription.id,
      this.calculateNextBillingDate(now, frequency),
    );

    this.logger.log(
      `Created ${opts.recurring ? "recurring" : "initial"} billing ${created.id} for ${businessSubscription.id} amount=${amount}`,
    );
  }

  /**
   * The invoice's lines — what the billing view, the invoice and the totals are
   * built from. Payback parity: one line for the subscription fee (after the
   * plan and yearly discounts) and, on a first invoice, one for the
   * integration fee. An upgrade credit is taken off the subscription fee first,
   * then the integration fee, so no line goes negative.
   */
  private buildLineItems(
    subscription: SubscriptionEntity,
    frequency: ESubscriptionFrequency,
    opts: { includeIntegrationFee: boolean; recurring: boolean; credit: number },
  ): { description: string; quantity: number; unitPrice: number }[] {
    const round = (n: number) => Math.round(n * 100) / 100;
    let remainingCredit = opts.credit;
    const applyCredit = (price: number) => {
      const taken = Math.min(price, remainingCredit);
      remainingCredit -= taken;
      return round(price - taken);
    };

    const yearlyNote =
      frequency === ESubscriptionFrequency.YEARLY && subscription.yearlyDiscount
        ? ` (Yearly with ${subscription.yearlyDiscount}% discount)`
        : frequency === ESubscriptionFrequency.YEARLY
          ? " (Yearly)"
          : " (Monthly)";
    const creditNote =
      opts.credit > 0 ? ` — upgrade credit ${opts.credit.toFixed(2)} applied` : "";

    const items: { description: string; quantity: number; unitPrice: number }[] =
      [];
    const fee = applyCredit(
      this.computeInvoiceAmount(subscription, frequency, false),
    );
    if (fee > 0) {
      items.push({
        description: `${subscription.title} - Subscription Fee${opts.recurring ? " (Recurring)" : ""}${yearlyNote}${creditNote}`,
        quantity: 1,
        unitPrice: fee,
      });
    }
    const integrationFee = Number(subscription.integrationFee) || 0;
    if (opts.includeIntegrationFee && integrationFee > 0) {
      const price = applyCredit(integrationFee);
      if (price > 0) {
        items.push({
          description: `${subscription.title} - Integration Fee`,
          quantity: 1,
          unitPrice: price,
        });
      }
    }
    return items;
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

  /** Prorated credit for unused time on the old plan at the moment of upgrade. */
  private computeUpgradeCredit(
    oldPrice: number,
    oldFrequency: ESubscriptionFrequency | undefined,
    oldAccessUntil: Date | null,
    now: Date,
  ): number {
    if (!oldFrequency || !oldAccessUntil || oldPrice <= 0) return 0;
    const unusedMs = oldAccessUntil.getTime() - now.getTime();
    if (unusedMs <= 0) return 0;
    const periodDays = this.daysInPeriod(oldFrequency);
    if (periodDays <= 0) return 0;
    const unusedDays = unusedMs / (24 * 60 * 60 * 1000);
    const credit = (unusedDays / periodDays) * oldPrice;
    return Math.round(Math.min(credit, oldPrice) * 100) / 100;
  }

  /** Approximate calendar-day length of a billing period, for proration. */
  private daysInPeriod(frequency: ESubscriptionFrequency): number {
    switch (frequency) {
      case ESubscriptionFrequency.MONTHLY:
        return 30;
      case ESubscriptionFrequency.YEARLY:
        return 365;
      // "fixed" is a one-time price, not a recurring period — no proration.
      case ESubscriptionFrequency.FIXED:
      default:
        return 0;
    }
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
