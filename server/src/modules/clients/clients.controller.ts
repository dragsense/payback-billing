import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  EPermissionAction,
  EResource,
  querySchema,
  clientListQuerySchema,
  createClientSchema,
  updateClientSchema,
  type IMessageResponse,
  type IListStats,
  type IPaginatedResponse,
  type TClientListQuery,
  type TCreateClientData,
  type ICreateClientResponse,
  type TUpdateClientData,
  type IClient,
  type ICompany,
  type TQuery
} from "@payback-billing/contracts";
import { AllowApiKey, RequirePermissions, RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientsService } from "./clients.service";

@ApiTags("Clients")
@ApiBearerAuth("access-token")
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@AllowApiKey()
@Controller("clients")
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientListQuerySchema))
    query: TClientListQuery,
  ): Promise<IPaginatedResponse<IClient>> {
    return this.clients.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(clientListQuerySchema))
    query: TClientListQuery,
  ): Promise<IListStats> {
    return this.clients.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(querySchema)) query: TQuery): Promise<IClient> {
    return this.clients.get(id, query);
  }

  /** The client's company (`clients.companyId`) — null when it has none. */
  @Get(":id/company")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.READ,
  })
  getCompany(@Param("id", ParseUUIDPipe) id: string): Promise<ICompany | null> {
    return this.clients.getCompany(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createClientSchema))
    body: TCreateClientData,
  ): Promise<ICreateClientResponse> {
    return this.clients.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateClientSchema))
    body: TUpdateClientData,
  ): Promise<IMessageResponse> {
    return this.clients.update(id, body);
  }

  @Delete(":id")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clients.remove(id);
  }

  @Patch(":id/deactivate")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.UPDATE,
  })
  deactivate(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clients.setActive(id, false);
  }

  @Patch(":id/activate")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.UPDATE,
  })
  activate(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clients.setActive(id, true);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.clients.restore(id);
  }
}
