import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  ESubscriptionFeatures,
  activateClientSubscriptionSchema,
  clientSubscriptionListQuerySchema,
  type IClientSubscription,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientSubscriptionListQuery,
  type TActivateClientSubscriptionData,
  type TActivateClientSubscriptionResponse,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { Timezone } from "../../common/context";
import { ZodValidationPipe } from "../../common/validation";
import { ClientSubscriptionsService } from "./client-subscriptions.service";

@ApiTags("Client Subscriptions")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.CLIENTSUBSCRIPTION)
@Controller("client-subscriptions")
export class ClientSubscriptionsController {
  constructor(
    private readonly clientSubscriptions: ClientSubscriptionsService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientSubscriptionListQuerySchema))
    query: TClientSubscriptionListQuery,
  ): Promise<IPaginatedResponse<IClientSubscription>> {
    return this.clientSubscriptions.list(query);
  }

  // Assigning a plan is a create; suspend and cancel below are updates.
  @Post("activate")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.CREATE,
  })
  activate(
    @Body(new ZodValidationPipe(activateClientSubscriptionSchema))
    body: TActivateClientSubscriptionData,
    @Timezone() timezone: string,
  ): Promise<TActivateClientSubscriptionResponse> {
    return this.clientSubscriptions.activate(body, timezone);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clientSubscriptions.cancel(id);
  }

  @Patch(":id/suspend")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionExtraAction.SUSPEND,
  })
  suspend(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clientSubscriptions.suspend(id);
  }
}
