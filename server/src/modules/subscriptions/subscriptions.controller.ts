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
  EUserLevels,
  createSubscriptionSchema,
  subscriptionListQuerySchema,
  updateSubscriptionSchema,
  type IMessageResponse,
  type IListStats,
  type IPaginatedResponse,
  type ISubscription,
  type TCreateSubscriptionData,
  type TCreateSubscriptionResponse,
  type TSubscriptionListQuery,
  type TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import { MaxUserLevel, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { SubscriptionsService } from "./subscriptions.service";

@ApiTags("Subscriptions")
@ApiBearerAuth("access-token")
@Controller("subscriptions")
// The platform's own plans — the platform owner's alone.
@MaxUserLevel(EUserLevels.PLATFORM_OWNER)
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(subscriptionListQuerySchema))
    query: TSubscriptionListQuery,
  ): Promise<IPaginatedResponse<ISubscription>> {
    return this.subscriptions.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(subscriptionListQuerySchema))
    query: TSubscriptionListQuery,
  ): Promise<IListStats> {
    return this.subscriptions.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ISubscription> {
    return this.subscriptions.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createSubscriptionSchema))
    body: TCreateSubscriptionData,
  ): Promise<TCreateSubscriptionResponse> {
    return this.subscriptions.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateSubscriptionSchema))
    body: TUpdateSubscriptionData,
  ): Promise<IMessageResponse> {
    return this.subscriptions.update(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.subscriptions.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.subscriptions.restore(id);
  }
}
