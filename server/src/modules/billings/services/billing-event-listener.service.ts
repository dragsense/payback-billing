import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { runWithEventContext, type EventPayload } from "../../../common/events";
import type { BillingEntity } from "../entities";
import { BillingEmailService } from "./billing-email.service";

/** Side effects for billing lifecycle — currently just the paid-invoice email. */
@Injectable()
export class BillingEventListenerService {
  private readonly logger = new Logger(BillingEventListenerService.name);

  constructor(private readonly emails: BillingEmailService) {}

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
