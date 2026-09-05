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
  type IMessageResponse,
  type IPaginatedResponse,
  type TActivateBusinessSubscriptionData,
  type TBusinessSubscriptionListQuery,
  type TCreateBusinessSubscriptionData,
  type TCreateBusinessSubscriptionResponse,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessSubscriptionEntity } from "./entities";
import { BusinessSubscriptionsService } from "./business-subscriptions.service";

@ApiTags("Business Subscriptions")
@ApiBearerAuth("access-token")
@Controller("business-subscriptions")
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
  ): Promise<IPaginatedResponse<BusinessSubscriptionEntity>> {
    return this.businessSubscriptions.list(query);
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
    body: TActivateBusinessSubscriptionData = {},
  ): Promise<IMessageResponse> {
    return this.businessSubscriptions.activate(id, body);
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
