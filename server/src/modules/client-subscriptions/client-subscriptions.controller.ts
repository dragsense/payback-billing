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
  activateClientSubscriptionSchema,
  clientSubscriptionListQuerySchema,
  createClientSubscriptionSchema,
  upgradeClientSubscriptionSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TActivateClientSubscriptionData,
  type TClientSubscriptionListQuery,
  type TCreateClientSubscriptionData,
  type TCreateClientSubscriptionResponse,
  type TUpgradeClientSubscriptionData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientSubscriptionsService } from "./client-subscriptions.service";
import { ClientSubscriptionEntity } from "./entities";

@ApiTags("Client Subscriptions")
@ApiBearerAuth("access-token")
@Controller("client-subscriptions")
export class ClientSubscriptionsController {
  constructor(private readonly clientSubscriptions: ClientSubscriptionsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientSubscriptionListQuerySchema))
    query: TClientSubscriptionListQuery,
  ): Promise<IPaginatedResponse<ClientSubscriptionEntity>> {
    return this.clientSubscriptions.list(query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createClientSubscriptionSchema))
    body: TCreateClientSubscriptionData,
  ): Promise<TCreateClientSubscriptionResponse> {
    return this.clientSubscriptions.create(body);
  }

  @Patch(":id/activate")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  activate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(activateClientSubscriptionSchema))
    body: TActivateClientSubscriptionData = {},
  ): Promise<IMessageResponse> {
    return this.clientSubscriptions.activate(id, body);
  }

  @Patch(":id/upgrade")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  upgrade(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upgradeClientSubscriptionSchema))
    body: TUpgradeClientSubscriptionData,
  ): Promise<IMessageResponse> {
    return this.clientSubscriptions.upgrade(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  cancel(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clientSubscriptions.cancel(id);
  }

  @Patch(":id/suspend")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  suspend(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clientSubscriptions.suspend(id);
  }

  @Patch(":id/expire")
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.UPDATE,
  })
  expire(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clientSubscriptions.expire(id);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clientSubscriptions.remove(id);
  }
}
