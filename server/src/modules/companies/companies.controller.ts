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
  EPermissionAction,
  EResource,
  companyListQuerySchema,
  createCompanySchema,
  querySchema,
  updateCompanySchema,
  type ICompany,
  type IListStats,
  type IPaginatedResponse,
  type TCompanyListQuery,
  type TCreateCompanyData,
  type TCreateCompanyResponse,
  type TQuery,
  type TUpdateCompanyData,
} from "@payback-billing/contracts";
import { AllowApiKey, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { CompaniesService } from "./companies.service";

/**
 * The one company endpoint. `GET /` with a `type` filter is what the billing
 * recipient picker uses — it asks for buyers — and `userId` narrows to one
 * owner's companies, so there are no per-owner read routes.
 */
@ApiTags("Companies")
@ApiBearerAuth("access-token")
@AllowApiKey()
@Controller("companies")
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(companyListQuerySchema))
    query: TCompanyListQuery,
  ): Promise<IPaginatedResponse<ICompany>> {
    return this.companies.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(companyListQuerySchema))
    query: TCompanyListQuery,
  ): Promise<IListStats> {
    return this.companies.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(querySchema)) query: TQuery,
  ): Promise<ICompany> {
    return this.companies.get(id, query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createCompanySchema))
    body: TCreateCompanyData,
  ): Promise<TCreateCompanyResponse> {
    return this.companies.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCompanySchema))
    body: TUpdateCompanyData,
  ): Promise<ICompany> {
    return this.companies.update(id, body);
  }

  @Delete(":id")
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<ICompany> {
    return this.companies.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.COMPANY,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<ICompany> {
    return this.companies.restore(id);
  }
}
