import { Injectable, Logger } from "@nestjs/common";
import type { EIntegrationType } from "@payback-billing/contracts";
import { OnEvent } from "@nestjs/event-emitter";
import { runWithEventContext, type EventPayload } from "../../../common/events";
import type { BillingEntity } from "../entities";
import { BillingEmailService } from "./billing-email.service";
import {
  BillingNotificationService,
  type TBillingNotificationKind,
} from "./billing-notification.service";
import { BillingIntegrationSubmissionService } from "./integrations/billing-integration-submission.service";

/**
 * Side effects for the billing lifecycle: tax filing, the paid-invoice email,
 * and a notification to the recipient at every step.
 */
@Injectable()
export class BillingEventListenerService {
  private readonly logger = new Logger(BillingEventListenerService.name);

  constructor(
    private readonly emails: BillingEmailService,
    private readonly submissions: BillingIntegrationSubmissionService,
    private readonly notifications: BillingNotificationService,
  ) {}

  /** Tell the recipient. The service itself never throws. */
  private async notifyRecipient(
    kind: TBillingNotificationKind,
    payload: EventPayload,
  ): Promise<void> {
    const billing = payload.entity as BillingEntity | undefined;
    if (!billing) {
      this.logger.warn(
        `billing.${kind} for ${payload.entityId}: no entity on payload — no notification`,
      );
      return;
    }
    const reason = (payload.data as { reason?: unknown } | undefined)?.reason;
    await this.notifications.notify(
      kind,
      billing,
      typeof reason === "string" ? reason : undefined,
    );
  }

  @OnEvent("billing.updated")
  async onUpdated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, () =>
      this.notifyRecipient("updated", payload),
    );
  }

  @OnEvent("billing.deleted")
  async onDeleted(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, () =>
      this.notifyRecipient("deleted", payload),
    );
  }

  @OnEvent("billing.failed")
  async onFailed(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, () =>
      this.notifyRecipient("failed", payload),
    );
  }

  @OnEvent("billing.cancelled")
  async onCancelledBilling(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, () =>
      this.notifyRecipient("cancelled", payload),
    );
  }

  @OnEvent("billing.refunded")
  async onRefunded(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, () =>
      this.notifyRecipient("refunded", payload),
    );
  }

  /**
   * File a new billing with the authority its buyer is registered with.
   *
   * Runs for every creation path — the billing form, the Excel import and the
   * subscription invoices — because all three come through here. Whether
   * anything is actually filed is decided by the buyer company's tax authority,
   * so a billing raised against an unregistered buyer is simply left alone.
   *
   * `sendToTaxAuthority` is the caller's opt-in: the flag says "file this one",
   * the company says where.
   *
   * `sendToIntegration` is the billing form naming the authority outright, and
   * wins: the billing goes to that one, whatever the buyer is registered with.
   */
  @OnEvent("billing.created")
  async onCreated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      // Before filing, which is slow and may bail out early below.
      await this.notifyRecipient("created", payload);

      const data = payload.data as
        | {
            sendToTaxAuthority?: boolean;
            sendToIntegration?: EIntegrationType | null;
          }
        | undefined;
      const billingId = payload.entityId;
      if (!billingId) return;

      if (data?.sendToIntegration) {
        const type = data.sendToIntegration;
        // Never throws out of the listener: the billing is already saved, and
        // the attempt is recorded against it for the integrations panel.
        await this.submissions
          .send(billingId, type)
          .then((result) =>
            this.logger.log(
              `Billing ${billingId} sent to ${type}: ${result.status}`,
            ),
          )
          .catch((error: unknown) =>
            this.logger.warn(
              `Billing ${billingId} not filed with ${type} — ${
                error instanceof Error ? error.message : String(error)
              }`,
            ),
          );
        return;
      }

      if (!data?.sendToTaxAuthority) return;

      const { submitted, skipped } =
        await this.submissions.sendToTaxpayerAuthority(billingId);

      if (submitted.length > 0) {
        this.logger.log(
          `Billing ${billingId} filed with ${submitted.join(", ")}`,
        );
      }
      for (const reason of skipped) {
        this.logger.warn(`Billing ${billingId} not filed — ${reason}`);
      }
    });
  }

  @OnEvent("billing.paid")
  async onPaid(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      const billing = payload.entity as BillingEntity | undefined;
      if (!billing) {
        this.logger.warn(
          `billing.paid for ${payload.entityId}: no entity on payload — skip email`,
        );
        return;
      }
      await this.notifications.notify("paid", billing);
      try {
        await this.emails.sendPaid(billing);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed paid email for ${billing.id}: ${message}`);
      }
    });
  }
}
