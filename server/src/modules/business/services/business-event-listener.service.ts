import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  BaseBusinessService,
  BaseUsersService,
} from "../../../common/base";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";
import { BusinessEmailService } from "./business-email.service";

/** Welcome email on manual `business.credentials.created`. */
@Injectable()
export class BusinessEventListener {
  private readonly logger = new Logger(BusinessEventListener.name);

  constructor(
    private readonly businesses: BaseBusinessService,
    private readonly users: BaseUsersService,
    private readonly businessEmail: BusinessEmailService,
  ) {}

  @OnEvent("business.credentials.created")
  async onCredentialsCreated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      const entityId = payload.entityId;
      if (!entityId) {
        this.logger.warn(
          "business.credentials.created missing entityId — skipped",
        );
        return;
      }

      const password =
        typeof payload.data?.tempPassword === "string"
          ? payload.data.tempPassword
          : undefined;
      if (!password) {
        this.logger.warn(
          `business.credentials.created ${entityId}: no tempPassword — skipped`,
        );
        return;
      }

      try {
        const business = await this.businesses.findById(entityId);
        if (!business?.userId) {
          this.logger.warn(
            `business.credentials.created ${entityId}: business/owner missing — skipped`,
          );
          return;
        }

        const owner = await this.users.findById(business.userId);
        if (!owner?.email) {
          this.logger.warn(
            `business.credentials.created ${entityId}: owner email missing — skipped`,
          );
          return;
        }

        await this.businessEmail.sendBusinessCreatedEmail({
          business,
          owner,
          password,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed credentials email for ${entityId}: ${message}`,
        );
      }
    });
  }
}
