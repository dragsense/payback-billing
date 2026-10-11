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
  activateBusinessSubscriptionSchema,
  type IBusinessSubscription,
  type IPortalAccessStatus,
  type IMessageResponse,
  type TActivateBusinessSubscriptionData,
  type TActivateBusinessSubscriptionResponse,
} from "@payback-billing/contracts";
import {
  CurrentUser,
  RequirePermissions,
  SkipBusinessAccess,
} from "../../common/auth";
import type { UserEntity } from "../../common/base";
import { Timezone } from "../../common/context";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessSubscriptionsService } from "./business-subscriptions.service";

@ApiTags("Business Subscriptions")
@ApiBearerAuth("access-token")
@Controller("business-subscriptions")
@SkipBusinessAccess()
export class BusinessSubscriptionsController {
  constructor(
    private readonly businessSubscriptions: BusinessSubscriptionsService,
  ) {}

  /**
   * The signed-in business user's portal status (admin / staff / client) —
   * the SPA reads this to show "business not active" instead of the app.
   * No permission needed: it only describes the caller's own portal.
   */
  @Get("me/portal-status")
  getMyPortalStatus(@CurrentUser() user: UserEntity): Promise<IPortalAccessStatus> {
    return this.businessSubscriptions.getPortalStatus(user);
  }

  @Get("current")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  getCurrent(
    @Query("businessId", ParseUUIDPipe) businessId: string,
  ): Promise<IBusinessSubscription | null> {
    return this.businessSubscriptions.getCurrent(businessId);
  }

  @Post("activate")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.CREATE,
  })
  activate(
    @Body(new ZodValidationPipe(activateBusinessSubscriptionSchema))
    body: TActivateBusinessSubscriptionData,
    @Timezone() timezone: string,
  ): Promise<TActivateBusinessSubscriptionResponse> {
    return this.businessSubscriptions.activate(body, timezone);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessSubscriptions.cancel(id);
  }

  @Patch(":id/suspend")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionExtraAction.SUSPEND,
  })
  suspend(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessSubscriptions.suspend(id);
  }
}
