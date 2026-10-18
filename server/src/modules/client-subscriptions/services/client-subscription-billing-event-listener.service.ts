import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  EBillingType,
  EClientSubscriptionBillingFrequency,
  EScheduleFrequency,
  EScheduleTargetType,
  ESubscriptionBillingCurrency,
  ESubscriptionAssignmentStatus,
  EIntegrationType,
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
  ClientSubscriptionsService,
  PROCESS_CLIENT_SUBSCRIPTION_BILLING,
  subscriptionEndDate,
} from "../client-subscriptions.service";
import {
  ClientSubscriptionBillingEntity,
  type ClientSubscriptionEntity,
} from "../entities";
import type { ClientSubscriptionPlanEntity } from "../../client-subscription-plans/entities";

export { PROCESS_CLIENT_SUBSCRIPTION_BILLING };

/**
 * Same shape as `BusinessSubscriptionBillingEventListener`:
 * - Trial active → no invoice until `trialEndsAt`; first schedule fires then.
 * - No trial → create first invoice now (optional signup fee), then schedule
 *   recurring from the next period.
 * - Recurring runs never re-apply the signup fee (first linked billing only).
 *
 * `EScheduleFrequency` only has daily/weekly/monthly/yearly, so QUARTERLY and
 * BI_ANNUALLY chain forward as one-shot (`ONCE`) schedules recreated after
 * each run instead of a native cron cadence.
 */
@Injectable()
export class ClientSubscriptionBillingEventListener implements OnModuleInit {
  private readonly logger = new Logger(
    ClientSubscriptionBillingEventListener.name,
  );
  private readonly links: IBoundEntityService<ClientSubscriptionBillingEntity>;

  constructor(
    private readonly clientSubscriptions: ClientSubscriptionsService,
    entityService: EntityService,
    private readonly billings: BillingsService,
    private readonly companies: CompaniesService,
    private readonly schedules: ScheduleService,
    private readonly actions: ActionRegistryService,
  ) {
    this.links = entityService.bind(ClientSubscriptionBillingEntity, {
      alias: "clientSubscriptionBilling",
      searchable: [],
      sortable: ["createdAt"],
      defaultSort: { field: "createdAt", order: "DESC" },
      filters: {},
    });
  }

  onModuleInit() {
    this.actions.registerAction(PROCESS_CLIENT_SUBSCRIPTION_BILLING, {
      description: "Process recurring client subscription billing",
      retryable: true,
      timeout: 30_000,
      handler: (data) =>
        this.handleProcessClientSubscriptionBilling(
          (data ?? {}) as {
            clientSubscriptionId?: string;
            clientId?: string;
            currentUserId?: string;
            includeSignupFee?: boolean;
          },
        ),
    });
  }

  @OnEvent("clientsubscription.cancelled")
  async onCancelled(payload: EventPayload): Promise<void> {
    await this.cancelSchedules(payload);
  }

  @OnEvent("clientsubscription.suspended")
  async onSuspended(payload: EventPayload): Promise<void> {
    await this.cancelSchedules(payload);
  }

  @OnEvent("clientsubscription.activated")
  async onActivated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.clientSubscriptions.get(payload.entityId);
        const currentUserId =
          typeof payload.data?.currentUserId === "string"
            ? payload.data.currentUserId
            : undefined;
        const includeSignupFee = payload.data?.includeSignupFee === true;
        await this.scheduleClientSubscriptionBilling(
          row,
          currentUserId,
          includeSignupFee,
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
  @OnEvent("clientsubscription.upgraded")
  async onUpgraded(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.clientSubscriptions.get(payload.entityId);
        const plan = row.clientSubscription;
        if (!plan?.billingFrequency) return;

        await this.schedules.cancelActiveByEntityActions(payload.entityId, [
          PROCESS_CLIENT_SUBSCRIPTION_BILLING,
        ]);

        const currentUserId =
          typeof payload.data?.currentUserId === "string"
            ? payload.data.currentUserId
            : undefined;
        const includeSignupFee = payload.data?.includeSignupFee === true;
        const oldPrice = Number(payload.data?.oldPrice) || 0;
        const oldFrequency = payload.data?.oldBillingFrequency as
          | EClientSubscriptionBillingFrequency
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
          includeSignupFee,
          recurring: false,
          creditAmount: credit,
        });

        const billingStartDate = this.nextDateFromFrequency(
          now,
          plan.billingFrequency,
        );
        await this.createBillingSchedule(
          row,
          plan,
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

  private async cancelSchedules(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const n = await this.schedules.cancelActiveByEntityActions(
          payload.entityId,
          [PROCESS_CLIENT_SUBSCRIPTION_BILLING],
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

  private async handleProcessClientSubscriptionBilling(data: {
    clientSubscriptionId?: string;
    clientId?: string;
    currentUserId?: string;
    includeSignupFee?: boolean;
  }): Promise<void> {
    const clientSubscriptionId = data.clientSubscriptionId;
    if (!clientSubscriptionId) {
      throw new NotFoundException("clientSubscriptionId required");
    }

    const row = await this.clientSubscriptions.get(clientSubscriptionId);
    if (row.status !== ESubscriptionAssignmentStatus.ACTIVE) {
      this.logger.log(
        `Client subscription ${clientSubscriptionId} inactive — skip`,
      );
      return;
    }

    const isFirstInvoice = !(await this.links.get(
      { clientSubscriptionId },
      { access: [] },
    ));

    await this.createSubscriptionInvoice(row, {
      includeSignupFee: isFirstInvoice && data.includeSignupFee === true,
      recurring: !isFirstInvoice,
    });

    // Native cron (daily/weekly/monthly/yearly) auto-advances; quarterly and
    // bi-annual have no native cadence, so chain the next one-shot run.
    const plan = row.clientSubscription;
    if (
      plan?.billingFrequency === EClientSubscriptionBillingFrequency.QUARTERLY ||
      plan?.billingFrequency === EClientSubscriptionBillingFrequency.BI_ANNUALLY
    ) {
      const nextDate = this.nextDateFromFrequency(
        new Date(),
        plan.billingFrequency,
      );
      await this.createBillingSchedule(
        row,
        plan,
        nextDate,
        data.currentUserId,
        false,
      );
    }
  }

  /**
   * Trial active → schedule fires at `trialEndsAt` (first run performs the
   * initial charge). No trial → invoice now, schedule the following period.
   */
  private async scheduleClientSubscriptionBilling(
    row: ClientSubscriptionEntity,
    currentUserId?: string,
    includeSignupFee = false,
  ): Promise<void> {
    const plan = row.clientSubscription;
    if (!plan?.billingFrequency) {
      this.logger.log(
        `Client subscription ${row.id} has no billing frequency — skip schedule`,
      );
      return;
    }

    const now = new Date();
    const trialEndsAt = row.trialEndsAt ? new Date(row.trialEndsAt) : null;
    const trialActive = Boolean(
      trialEndsAt && trialEndsAt.getTime() > now.getTime(),
    );

    // Reactivated with paid time left (cancelled before `accessUntil`): that
    // time is already paid for, so the first charge waits until it runs out.
    const paidUntil = row.accessUntil ? new Date(row.accessUntil) : null;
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
        `${trialActive ? "Trial active" : "Paid time left"} for ${row.id}; first billing at ${billingStartDate.toISOString()}`,
      );
    } else {
      await this.createSubscriptionInvoice(row, {
        includeSignupFee,
        recurring: false,
      });
      billingStartDate = this.nextDateFromFrequency(now, plan.billingFrequency);
    }

    await this.createBillingSchedule(
      row,
      plan,
      billingStartDate,
      currentUserId,
      // First scheduled run may still be the initial charge (deferred case).
      deferTo ? includeSignupFee : false,
    );
  }

  private async createBillingSchedule(
    row: ClientSubscriptionEntity,
    plan: ClientSubscriptionPlanEntity,
    billingStartDate: Date,
    currentUserId: string | undefined,
    includeSignupFee: boolean,
  ): Promise<void> {
    const timezone = row.timezone ?? "UTC";
    const clientName = this.clientName(row);
    const scheduleFrequency = this.mapToScheduleFrequency(
      plan.billingFrequency!,
    );

    const monthDays = [billingStartDate.getUTCDate()];
    let months: number[] | undefined;
    let weekDays: number[] | undefined;
    if (scheduleFrequency === EScheduleFrequency.YEARLY) {
      months = [billingStartDate.getUTCMonth() + 1];
    }
    if (scheduleFrequency === EScheduleFrequency.WEEKLY) {
      weekDays = [billingStartDate.getUTCDay()];
    }

    await this.schedules.createSchedule({
      // Client name in the title so a schedule row is identifiable on its own.
      title: clientName
        ? `Client Subscription Billing - ${clientName} - ${plan.title}`
        : `Client Subscription Billing - ${plan.title}`,
      description: clientName
        ? `Recurring billing for ${clientName} on ${plan.title}`
        : `Recurring billing for client subscription ${plan.title}`,
      action: PROCESS_CLIENT_SUBSCRIPTION_BILLING,
      entityId: row.id,
      frequency: scheduleFrequency,
      monthDays,
      months,
      weekDays,
      startDate: billingStartDate,
      nextRunDate: billingStartDate,
      // A plan with an expiry stops billing once it ends.
      endDate: subscriptionEndDate(plan, new Date(row.startDate ?? row.createdAt)),
      timeOfDay: "00:00",
      timezone,
      retryOnFailure: true,
      data: {
        clientSubscriptionId: row.id,
        clientId: row.clientId,
        // Names alongside the ids, so the schedules screen can say which
        // client and plan a run belongs to without another lookup.
        targetType: EScheduleTargetType.CLIENT,
        targetName: clientName,
        subscriptionName: plan.title,
        frequency: plan.billingFrequency,
        lastBillingDate: billingStartDate.toISOString(),
        currentUserId,
        includeSignupFee,
      },
    });

    this.logger.log(
      `Scheduled recurring billing for ${plan.title} from ${billingStartDate.toISOString()}`,
    );
  }

  private async createSubscriptionInvoice(
    row: ClientSubscriptionEntity,
    opts: {
      includeSignupFee: boolean;
      recurring: boolean;
      /** Prorated credit from an upgrade's unused old-plan time. */
      creditAmount?: number;
    },
  ): Promise<void> {
    const client = row.client;
    const plan = row.clientSubscription;
    if (!client?.userId || !plan) {
      throw new NotFoundException("Client owner or subscription plan missing");
    }

    const credit = opts.creditAmount ?? 0;
    let amount = this.computeInvoiceAmount(plan, opts.includeSignupFee);
    if (credit > 0) {
      amount = Math.max(0, Math.round((amount - credit) * 100) / 100);
    }
    if (amount <= 0) {
      this.logger.warn(
        credit > 0
          ? `Upgrade credit covers the full amount for client subscription ${row.id} — no invoice created`
          : `Invalid price for client subscription ${row.id}`,
      );
      // Still record the paid-through period even with no invoice.
      if (plan.billingFrequency) {
        await this.clientSubscriptions.updateAccessUntil(
          row.id,
          this.nextDateFromFrequency(new Date(), plan.billingFrequency),
        );
      }
      return;
    }

    // Billings name a company, so the client needs one before it can be
    // invoiced. Skip rather than throw: a missing company is a setup gap, not
    // a reason to fail the subscription event.
    const company = client.companyId
      ? await this.companies.findById(client.companyId)
      : null;
    if (!company) {
      this.logger.warn(
        `Client subscription ${row.id}: client has no company — no invoice created`,
      );
      return;
    }

    const now = new Date();
    const due = new Date(now);
    due.setUTCDate(due.getUTCDate() + 7);

    const feeNote =
      opts.includeSignupFee && Number(plan.signupFee) > 0
        ? " (includes signup fee)"
        : "";
    const creditNote = credit > 0 ? ` (upgrade, credited ${credit.toFixed(2)})` : "";
    const titleSuffix = opts.recurring ? " (Recurring)" : `${feeNote}${creditNote}`;

    // Where the invoice is filed is the plan's own setting. A plan saved before
    // it was a list still carries the single `sendToIntegration`.
    const storedFiling =
      plan.settings?.integrationTypes ?? plan.settings?.sendToIntegration ?? [];
    const billingCurrency =
      plan.billingCurrency ?? ESubscriptionBillingCurrency.USD;
    const enabled = await this.billings.listEnabledIntegrations();
    // Only authorities filed in the invoice's own currency: a subscription
    // invoice is raised unattended, with no one to give a conversion rate.
    const integrationTypes = (
      Array.isArray(storedFiling) ? storedFiling : [storedFiling]
    ).filter((type): type is EIntegrationType =>
      enabled.some(
        (option) => option.type === type && option.currency === billingCurrency,
      ),
    );

    // Any enabled tax integration makes every subscription line taxable.
    const isTaxable = enabled.length > 0;

    const created = await this.billings.create({
      title: `Client Subscription Payment - ${plan.title}${titleSuffix}`,
      description: opts.recurring
        ? `Recurring payment for ${plan.title} subscription`
        : `Initial payment for ${plan.title} subscription${feeNote}${creditNote}`,
      lineItems: this.buildLineItems(plan, { ...opts, credit }).map((item) => ({
        ...item,
        isTaxable,
      })),
      taxRate: Number(plan.taxRate) || 0,
      issueDate: now,
      dueDate: due,
      type: EBillingType.SALE_INVOICE,
      billingCurrency,
      companyId: company.id,
      saleType: plan.saleType ?? "Services",
      uoM: plan.uoM ?? "Numbers, pieces, units",
      hsCode: plan.hsCode ?? "9807.0000",
      sroNo: plan.sroNo,
      itemNo: plan.itemNo,
      furtherTax: plan.furtherTax,
      stWithheldAtSource: plan.stWithheldAtSource,
      extraTax: plan.extraTax,
      fedPayable: plan.fedPayable,
      integrationTypes,
    });

    await this.links.create({
      clientSubscriptionId: row.id,
      billingId: created.id,
      timezone: row.timezone,
    });

    if (plan.billingFrequency) {
      await this.clientSubscriptions.updateAccessUntil(
        row.id,
        this.nextDateFromFrequency(now, plan.billingFrequency),
      );
    }

    this.logger.log(
      `Created ${opts.recurring ? "recurring" : "initial"} billing ${created.id} for ${row.id} amount=${amount}`,
    );
  }

  /**
   * The invoice's lines — what the billing view, the invoice and the totals are
   * built from. Payback parity: one line for the subscription fee (after the
   * plan discount) and, on a first invoice, one for the signup fee. An upgrade
   * credit is taken off the subscription fee first, then the signup fee, so no
   * line goes negative.
   */
  private buildLineItems(
    plan: ClientSubscriptionPlanEntity,
    opts: { includeSignupFee: boolean; recurring: boolean; credit: number },
  ): { description: string; quantity: number; unitPrice: number }[] {
    const round = (n: number) => Math.round(n * 100) / 100;
    let remainingCredit = opts.credit;
    const applyCredit = (price: number) => {
      const taken = Math.min(price, remainingCredit);
      remainingCredit -= taken;
      return round(price - taken);
    };
    const creditNote =
      opts.credit > 0 ? ` — upgrade credit ${opts.credit.toFixed(2)} applied` : "";

    const items: { description: string; quantity: number; unitPrice: number }[] =
      [];
    const fee = applyCredit(this.computeInvoiceAmount(plan, false));
    if (fee > 0) {
      items.push({
        description: `${plan.title} - Subscription Fee${opts.recurring ? " (Recurring)" : ""}${creditNote}`,
        quantity: 1,
        unitPrice: fee,
      });
    }
    const signupFee = Number(plan.signupFee) || 0;
    if (opts.includeSignupFee && signupFee > 0) {
      const price = applyCredit(signupFee);
      if (price > 0) {
        items.push({
          description: `${plan.title} - Signup Fee`,
          quantity: 1,
          unitPrice: price,
        });
      }
    }
    return items;
  }

  private computeInvoiceAmount(
    plan: ClientSubscriptionPlanEntity,
    includeSignupFee: boolean,
  ): number {
    const price = Number(plan.price) || 0;
    const discountPercentage = Number(plan.discountPercentage) || 0;
    let amount = price;
    if (discountPercentage > 0) {
      amount = price * (1 - discountPercentage / 100);
    }
    if (includeSignupFee) {
      const fee = Number(plan.signupFee) || 0;
      if (fee > 0) amount += fee;
    }
    return Math.round(amount * 100) / 100;
  }

  /** Prorated credit for unused time on the old plan at the moment of upgrade. */
  private computeUpgradeCredit(
    oldPrice: number,
    oldFrequency: EClientSubscriptionBillingFrequency | undefined,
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
  private daysInPeriod(frequency: EClientSubscriptionBillingFrequency): number {
    switch (frequency) {
      case EClientSubscriptionBillingFrequency.DAILY:
        return 1;
      case EClientSubscriptionBillingFrequency.WEEKLY:
        return 7;
      case EClientSubscriptionBillingFrequency.MONTHLY:
        return 30;
      case EClientSubscriptionBillingFrequency.QUARTERLY:
        return 90;
      case EClientSubscriptionBillingFrequency.BI_ANNUALLY:
        return 182;
      case EClientSubscriptionBillingFrequency.ANNUALLY:
        return 365;
      default:
        return 0;
    }
  }

  private nextDateFromFrequency(
    from: Date,
    frequency: EClientSubscriptionBillingFrequency,
  ): Date {
    const next = new Date(from);
    switch (frequency) {
      case EClientSubscriptionBillingFrequency.DAILY:
        next.setUTCDate(next.getUTCDate() + 1);
        break;
      case EClientSubscriptionBillingFrequency.WEEKLY:
        next.setUTCDate(next.getUTCDate() + 7);
        break;
      case EClientSubscriptionBillingFrequency.MONTHLY:
        next.setUTCMonth(next.getUTCMonth() + 1);
        break;
      case EClientSubscriptionBillingFrequency.QUARTERLY:
        next.setUTCMonth(next.getUTCMonth() + 3);
        break;
      case EClientSubscriptionBillingFrequency.BI_ANNUALLY:
        next.setUTCMonth(next.getUTCMonth() + 6);
        break;
      case EClientSubscriptionBillingFrequency.ANNUALLY:
        next.setUTCFullYear(next.getUTCFullYear() + 1);
        break;
    }
    return next;
  }

  /** Client's display name from its portal user — empty when not loaded. */
  private clientName(row: ClientSubscriptionEntity): string | undefined {
    const user = row.client?.user;
    if (!user) return undefined;
    const full = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
    return full || user.email || undefined;
  }

  private mapToScheduleFrequency(
    frequency: EClientSubscriptionBillingFrequency,
  ): EScheduleFrequency {
    switch (frequency) {
      case EClientSubscriptionBillingFrequency.DAILY:
        return EScheduleFrequency.DAILY;
      case EClientSubscriptionBillingFrequency.WEEKLY:
        return EScheduleFrequency.WEEKLY;
      case EClientSubscriptionBillingFrequency.MONTHLY:
        return EScheduleFrequency.MONTHLY;
      case EClientSubscriptionBillingFrequency.ANNUALLY:
        return EScheduleFrequency.YEARLY;
      // No native quarterly/bi-annual cadence — chained one-shot runs.
      case EClientSubscriptionBillingFrequency.QUARTERLY:
      case EClientSubscriptionBillingFrequency.BI_ANNUALLY:
      default:
        return EScheduleFrequency.ONCE;
    }
  }
}
