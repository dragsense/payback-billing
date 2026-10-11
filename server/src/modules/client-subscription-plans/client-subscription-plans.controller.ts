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
  ESubscriptionFeatures,
  clientSubscriptionPlanListQuerySchema,
  createClientSubscriptionPlanSchema,
  updateClientSubscriptionPlanSchema,
  type IClientSubscriptionPlan,
  type IListStats,
  type IPaginatedResponse,
  type TClientSubscriptionPlanListQuery,
  type TCreateClientSubscriptionPlanData,
  type TCreateClientSubscriptionPlanResponse,
  type TUpdateClientSubscriptionPlanData,
  type IMessageResponse,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientSubscriptionPlansService } from "./client-subscription-plans.service";

@ApiTags("Client Subscription Plans")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.CLIENTSUBSCRIPTION)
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
  ): Promise<IPaginatedResponse<IClientSubscriptionPlan>> {
    return this.plans.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(clientSubscriptionPlanListQuerySchema))
    query: TClientSubscriptionPlanListQuery,
  ): Promise<IListStats> {
    return this.plans.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IClientSubscriptionPlan> {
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

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.plans.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTION_PLANS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.plans.restore(id);
  }
}
