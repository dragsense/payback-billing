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
  EResource,
  createSubscriptionSchema,
  subscriptionListQuerySchema,
  updateSubscriptionSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateSubscriptionData,
  type TCreateSubscriptionResponse,
  type TSubscriptionListQuery,
  type TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { SubscriptionEntity } from "./entities";
import { SubscriptionsService } from "./subscriptions.service";

@ApiTags("Subscriptions")
@ApiBearerAuth("access-token")
@Controller("subscriptions")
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
  ): Promise<IPaginatedResponse<SubscriptionEntity>> {
    return this.subscriptions.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<SubscriptionEntity> {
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
}
