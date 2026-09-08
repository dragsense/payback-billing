import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  activateBusinessSubscriptionSchema,
  businessSubscriptionListQuerySchema,
  createBusinessSubscriptionSchema,
  upgradeBusinessSubscriptionSchema,
  type IBusinessSubscription,
  type IMessageResponse,
  type IPaginatedResponse,
  type TActivateBusinessSubscriptionData,
  type TBusinessSubscriptionListQuery,
  type TCreateBusinessSubscriptionData,
  type TCreateBusinessSubscriptionResponse,
  type TUpgradeBusinessSubscriptionData,
} from "@payback-billing/contracts";
import { RequirePermissions, SkipBusinessAccess } from "../../common/auth";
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

  @Get()
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(businessSubscriptionListQuerySchema))
    query: TBusinessSubscriptionListQuery,
  ): Promise<IPaginatedResponse<IBusinessSubscription>> {
    return this.businessSubscriptions.list(query);
  }

  @Get("active")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  getActive(
    @Query("businessId", ParseUUIDPipe) businessId: string,
  ): Promise<IBusinessSubscription | null> {
    return this.businessSubscriptions.getActive(businessId);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBusinessSubscriptionSchema))
    body: TCreateBusinessSubscriptionData,
  ): Promise<TCreateBusinessSubscriptionResponse> {
    return this.businessSubscriptions.create(body);
  }

  @Patch(":id/activate")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  activate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(activateBusinessSubscriptionSchema))
    body: TActivateBusinessSubscriptionData = { includeIntegrationFee: false },
  ): Promise<IMessageResponse> {
    return this.businessSubscriptions.activate(id, body);
  }

  @Patch(":id/upgrade")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  upgrade(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upgradeBusinessSubscriptionSchema))
    body: TUpgradeBusinessSubscriptionData,
  ): Promise<IMessageResponse> {
    return this.businessSubscriptions.upgrade(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  cancel(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessSubscriptions.cancel(id);
  }

  @Patch(":id/suspend")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  suspend(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessSubscriptions.suspend(id);
  }

  @Patch(":id/expire")
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  expire(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessSubscriptions.expire(id);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.DELETE,
  })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.businessSubscriptions.remove(id);
  }
}
