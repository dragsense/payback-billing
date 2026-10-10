import { Injectable } from "@nestjs/common";
import {
  ENotificationPriority,
  ENotificationType,
} from "@payback-billing/contracts";
import { NotificationDispatcher } from "../../../common/base";
import type { BillingEntity } from "../entities";

export type TBillingNotificationKind =
  | "created"
  | "updated"
  | "deleted"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";

/**
 * Who hears about a billing, and what they are told.
 *
 * Two audiences, with different things to know:
 *  - the **recipient** — the portal user of the company billed — hears about
 *    everything that happens to their invoice;
 *  - the **business's admins** hear about money: a payment arriving, a payment
 *    failing, a refund. They raised the invoice, so its creation is not news.
 *
 * Whoever performed the action is never notified of it (the dispatcher drops
 * them), so an admin recording a payment tells the client, and a client
 * paying tells the admins.
 */
@Injectable()
export class BillingNotificationService {
  constructor(private readonly dispatcher: NotificationDispatcher) {}

  async notify(
    kind: TBillingNotificationKind,
    billing: BillingEntity,
    reason?: string,
  ): Promise<void> {
    const ref = billing.invoiceRef ? `Invoice ${billing.invoiceRef}` : "Invoice";
    const subject = `${ref} — ${billing.title}`;
    const amount = this.money(billing);
    const due = this.date(billing.dueDate);
    const buyer = billing.company?.companyName ?? "the client";
    const because = reason ? ` Reason: ${reason}` : "";
    const metadata = {
      billingId: billing.id,
      invoiceRef: billing.invoiceRef,
      status: billing.status,
      event: kind,
    };
    const toRecipient = (
      title: string,
      message: string,
      type = ENotificationType.INFO,
      priority = ENotificationPriority.NORMAL,
    ) =>
      this.dispatcher.notify({
        recipients: [billing.company?.userId],
        title,
        message,
        type,
        priority,
        entityType: "billing",
        metadata,
      });
    const toAdmins = async (
      title: string,
      message: string,
      type = ENotificationType.INFO,
      priority = ENotificationPriority.NORMAL,
    ) =>
      this.dispatcher.notify({
        recipients: await this.dispatcher.tenantAdmins(billing.tenantId),
        title,
        message,
        type,
        priority,
        entityType: "billing",
        metadata,
      });

    switch (kind) {
      case "created":
        await toRecipient(
          "New invoice",
          `${subject}: ${amount}${due ? `, due ${due}` : ""}.`,
        );
        return;
      case "updated":
        await toRecipient(
          "Invoice updated",
          `${subject} was changed. It now stands at ${amount}${due ? `, due ${due}` : ""}.`,
        );
        return;
      case "deleted":
        await toRecipient(
          "Invoice withdrawn",
          `${subject} has been withdrawn. Nothing is owed on it.`,
          ENotificationType.WARNING,
        );
        return;
      case "paid":
        await toRecipient(
          "Payment received",
          `${subject} is paid in full (${amount}). Thank you.`,
          ENotificationType.SUCCESS,
        );
        await toAdmins(
          "Invoice paid",
          `${subject}: ${buyer} paid ${amount}.`,
          ENotificationType.SUCCESS,
        );
        return;
      case "failed":
        await toRecipient(
          "Payment failed",
          `The payment for ${subject} (${amount}) did not go through.${because}`,
          ENotificationType.ERROR,
          ENotificationPriority.HIGH,
        );
        await toAdmins(
          "Payment failed",
          `${subject}: the payment from ${buyer} (${amount}) failed.${because}`,
          ENotificationType.ERROR,
          ENotificationPriority.HIGH,
        );
        return;
      case "cancelled":
        await toRecipient(
          "Invoice cancelled",
          `${subject} has been cancelled. Nothing is owed on it.${because}`,
          ENotificationType.WARNING,
        );
        return;
      case "refunded":
        await toRecipient(
          "Refund issued",
          `${subject}: ${amount} has been refunded.${because}`,
        );
        await toAdmins(
          "Invoice refunded",
          `${subject}: ${amount} was refunded to ${buyer}.${because}`,
        );
        return;
    }
  }

  private money(billing: BillingEntity): string {
    const amount = Number(billing.amount) || 0;
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: billing.billingCurrency || "USD",
      }).format(amount);
    } catch {
      return `${amount.toFixed(2)} ${billing.billingCurrency ?? ""}`.trim();
    }
  }

  private date(value: Date | string | null | undefined): string | null {
    if (!value) return null;
    return new Date(value).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
}
