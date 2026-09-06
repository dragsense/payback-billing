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
  clientListQuerySchema,
  createClientSchema,
  updateClientSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientListQuery,
  type TCreateClientData,
  type TCreateClientResponse,
  type TUpdateClientData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientsService } from "./clients.service";
import { ClientEntity } from "./entities";

@ApiTags("Clients")
@ApiBearerAuth("access-token")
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
  ): Promise<IPaginatedResponse<ClientEntity>> {
    return this.clients.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string) {
    return this.clients.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CLIENTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createClientSchema))
    body: TCreateClientData,
  ): Promise<TCreateClientResponse> {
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
}
