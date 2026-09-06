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
  clientSubscriptionBillingListQuerySchema,
  createClientSubscriptionBillingSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientSubscriptionBillingListQuery,
  type TCreateClientSubscriptionBillingData,
  type TCreateClientSubscriptionBillingResponse,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientSubscriptionBillingsService } from "./client-subscription-billings.service";
import { ClientSubscriptionBillingEntity } from "./entities";

@ApiTags("Client Subscription Billings")
@ApiBearerAuth("access-token")
@Controller("client-subscription-billings")
export class ClientSubscriptionBillingsController {
  constructor(
    private readonly billings: ClientSubscriptionBillingsService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_BILLINGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientSubscriptionBillingListQuerySchema))
    query: TClientSubscriptionBillingListQuery,
  ): Promise<IPaginatedResponse<ClientSubscriptionBillingEntity>> {
    return this.billings.list(query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_BILLINGS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createClientSubscriptionBillingSchema))
    body: TCreateClientSubscriptionBillingData,
  ): Promise<TCreateClientSubscriptionBillingResponse> {
    return this.billings.create(body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_BILLINGS,
    action: EPermissionAction.DELETE,
  })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.billings.remove(id);
  }
}
