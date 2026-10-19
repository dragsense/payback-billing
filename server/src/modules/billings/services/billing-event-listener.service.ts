import { Injectable, Logger } from "@nestjs/common";
import {
  EIntegrationEnvironment,
  EIntegrationSendAction,
  type EIntegrationType,
} from "@payback-billing/contracts";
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
   * File a new billing with the tax authorities it was created for.
   *
   * Runs for every creation path — the billing form, the Excel import and the
   * subscription invoices — because all of them come through here, each naming
   * its authorities in `integrationTypes`. None named, nothing is filed.
   */
  @OnEvent("billing.created")
  async onCreated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      // Before filing, which is slow.
      await this.notifyRecipient("created", payload);

      const billingId = payload.entityId;
      if (!billingId) return;
      const types =
        (payload.data as { integrationTypes?: EIntegrationType[] } | undefined)
          ?.integrationTypes ?? [];

      for (const type of types) {
        // Never throws out of the listener: the billing is already saved, and
        // the attempt is recorded against it for the integrations panel.
        await this.submissions
          // Filed on create goes to the live account; testing is a manual send.
          .send(
            billingId,
            type,
            EIntegrationEnvironment.PRODUCTION,
            EIntegrationSendAction.SUBMIT,
          )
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
