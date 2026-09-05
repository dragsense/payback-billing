import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  billingListQuerySchema,
  type IPaginatedResponse,
  type TBillingListQuery,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BillingEntity } from "./entities";
import { BillingsService } from "./billings.service";

@ApiTags("Billings")
@ApiBearerAuth("access-token")
@Controller("billings")
export class BillingsController {
  constructor(private readonly billings: BillingsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(billingListQuerySchema))
    query: TBillingListQuery,
  ): Promise<IPaginatedResponse<BillingEntity>> {
    return this.billings.list(query);
  }
}
