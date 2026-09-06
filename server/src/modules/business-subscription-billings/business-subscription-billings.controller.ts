import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  businessSubscriptionBillingListQuerySchema,
  createBusinessSubscriptionBillingSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessSubscriptionBillingListQuery,
  type TCreateBusinessSubscriptionBillingData,
  type TCreateBusinessSubscriptionBillingResponse,
} from "@payback-billing/contracts";
import { RequirePermissions, SkipBusinessAccess } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessSubscriptionBillingEntity } from "./entities";
import { BusinessSubscriptionBillingsService } from "./business-subscription-billings.service";

@ApiTags("Business Subscription Billings")
@ApiBearerAuth("access-token")
@Controller("business-subscription-billings")
@SkipBusinessAccess()
export class BusinessSubscriptionBillingsController {
  constructor(
    private readonly billings: BusinessSubscriptionBillingsService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTION_BILLINGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(businessSubscriptionBillingListQuerySchema))
    query: TBusinessSubscriptionBillingListQuery,
  ): Promise<IPaginatedResponse<BusinessSubscriptionBillingEntity>> {
    return this.billings.list(query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTION_BILLINGS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBusinessSubscriptionBillingSchema))
    body: TCreateBusinessSubscriptionBillingData,
  ): Promise<TCreateBusinessSubscriptionBillingResponse> {
    return this.billings.create(body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTION_BILLINGS,
    action: EPermissionAction.DELETE,
  })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.billings.remove(id);
  }
}
