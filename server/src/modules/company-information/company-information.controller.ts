import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  type ICompanyInformation,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { CompanyInformationService } from "./company-information.service";

@ApiTags("Company Information")
@ApiBearerAuth("access-token")
@Controller("company-information")
export class CompanyInformationController {
  constructor(
    private readonly companyInformation: CompanyInformationService,
  ) {}

  @Get("user/:userId")
  @RequirePermissions({
    resource: EResource.COMPANY_INFORMATION,
    action: EPermissionAction.READ,
  })
  getByUserId(
    @Param("userId", ParseUUIDPipe) userId: string,
  ): Promise<ICompanyInformation | null> {
    return this.companyInformation.findByUserId(userId);
  }

  /**
   * Every profile the user holds — the default plus one per integration.
   * `getByUserId` above still returns only the default, so existing callers
   * keep their shape.
   */
  @Get("user/:userId/profiles")
  @RequirePermissions({
    resource: EResource.COMPANY_INFORMATION,
    action: EPermissionAction.READ,
  })
  getProfilesByUserId(
    @Param("userId", ParseUUIDPipe) userId: string,
  ): Promise<ICompanyInformation[]> {
    return this.companyInformation.listByUserId(userId) as Promise<
      ICompanyInformation[]
    >;
  }
}
