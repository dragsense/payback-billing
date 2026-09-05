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
  businessListQuerySchema,
  createBusinessWithUserSchema,
  getQuerySchema,
  updateBusinessSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessListQuery,
  type TCreateBusinessResponse,
  type TCreateBusinessWithUserData,
  type TGetQuery,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { BusinessEntity } from "../../common/base";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessService } from "./business.service";

@ApiTags("Businesses")
@ApiBearerAuth("access-token")
@Controller("businesses")
export class BusinessController {
  constructor(private readonly businesses: BusinessService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(businessListQuerySchema))
    query: TBusinessListQuery,
  ): Promise<IPaginatedResponse<BusinessEntity>> {
    return this.businesses.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(getQuerySchema)) query: TGetQuery,
  ): Promise<BusinessEntity> {
    return this.businesses.get(id, query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBusinessWithUserSchema))
    body: TCreateBusinessWithUserData,
  ): Promise<TCreateBusinessResponse> {
    return this.businesses.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBusinessSchema))
    body: TUpdateBusinessData,
  ): Promise<IMessageResponse> {
    return this.businesses.update(id, body);
  }
}
