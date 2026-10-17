import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { ApiKeysService } from "../../../common/api-keys";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";

/**
 * When a business's subscription changes, revoke all its API keys if the
 * new plan no longer includes the API keys feature.
 */
@Injectable()
export class BusinessSubscriptionApiKeysEventListener {
  private readonly logger = new Logger(
    BusinessSubscriptionApiKeysEventListener.name,
  );

  constructor(private readonly apiKeys: ApiKeysService) {}

  @OnEvent("businesssubscription.activated")
  @OnEvent("businesssubscription.upgraded")
  @OnEvent("businesssubscription.cancelled")
  @OnEvent("businesssubscription.suspended")
  async onSubscriptionChanged(payload: EventPayload): Promise<void> {
    const businessId = payload.data?.businessId;
    if (typeof businessId !== "string") return;
    await runWithEventContext(payload, async () => {
      try {
        await this.apiKeys.syncWithPlan(businessId);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`API key sync failed for ${businessId}: ${message}`);
      }
    });
  }
}
