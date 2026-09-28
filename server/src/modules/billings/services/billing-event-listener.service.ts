import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { runWithEventContext, type EventPayload } from "../../../common/events";
import type { BillingEntity } from "../entities";
import { BillingEmailService } from "./billing-email.service";
import { BillingIntegrationSubmissionService } from "./integrations/billing-integration-submission.service";

/** Side effects for the billing lifecycle: tax filing and the paid-invoice email. */
@Injectable()
export class BillingEventListenerService {
  private readonly logger = new Logger(BillingEventListenerService.name);

  constructor(
    private readonly emails: BillingEmailService,
    private readonly submissions: BillingIntegrationSubmissionService,
  ) {}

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
   */
  @OnEvent("billing.created")
  async onCreated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      const data = payload.data as
        | { sendToTaxAuthority?: boolean }
        | undefined;
      if (!data?.sendToTaxAuthority) return;

      const billingId = payload.entityId;
      if (!billingId) return;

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
      try {
        await this.emails.sendPaid(billing);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed paid email for ${billing.id}: ${message}`);
      }
    });
  }
}
