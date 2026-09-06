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
  clientSubscriptionPlanListQuerySchema,
  createClientSubscriptionPlanSchema,
  updateClientSubscriptionPlanSchema,
  type IPaginatedResponse,
  type TClientSubscriptionPlanListQuery,
  type TCreateClientSubscriptionPlanData,
  type TCreateClientSubscriptionPlanResponse,
  type TUpdateClientSubscriptionPlanData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientSubscriptionPlansService } from "./client-subscription-plans.service";
import { ClientSubscriptionPlanEntity } from "./entities";

@ApiTags("Client Subscription Plans")
@ApiBearerAuth("access-token")
@Controller("client-subscription-plans")
export class ClientSubscriptionPlansController {
  constructor(private readonly plans: ClientSubscriptionPlansService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientSubscriptionPlanListQuerySchema))
    query: TClientSubscriptionPlanListQuery,
  ): Promise<IPaginatedResponse<ClientSubscriptionPlanEntity>> {
    return this.plans.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ClientSubscriptionPlanEntity> {
    return this.plans.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createClientSubscriptionPlanSchema))
    body: TCreateClientSubscriptionPlanData,
  ): Promise<TCreateClientSubscriptionPlanResponse> {
    return this.plans.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateClientSubscriptionPlanSchema))
    body: TUpdateClientSubscriptionPlanData,
  ): Promise<TCreateClientSubscriptionPlanResponse> {
    return this.plans.update(id, body);
  }
}
