import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  payablesAgingQuerySchema,
  supplierLedgerQuerySchema,
  type IPayablesAging,
  type ISupplierLedger,
  type TPayablesAgingQuery,
  type TSupplierLedgerQuery,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { PayablesService } from "./payables.service";

@ApiTags("Payables")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("payables")
export class PayablesController {
  constructor(private readonly payables: PayablesService) {}

  /** Unpaid invoices by supplier and age (not due, 0–30, 31–60, 61–90, 90+). */
  @Get("aging")
  @RequirePermissions({
    resource: EResource.PAYABLES,
    action: EPermissionAction.READ,
  })
  aging(
    @Query(new ZodValidationPipe(payablesAgingQuerySchema))
    query: TPayablesAgingQuery,
  ): Promise<IPayablesAging> {
    return this.payables.aging(query);
  }

  /** One supplier's ledger with a running balance. */
  @Get("suppliers/:supplierId/ledger")
  @RequirePermissions({
    resource: EResource.PAYABLES,
    action: EPermissionAction.READ,
  })
  ledger(
    @Param("supplierId", ParseUUIDPipe) supplierId: string,
    @Query(new ZodValidationPipe(supplierLedgerQuerySchema))
    query: TSupplierLedgerQuery,
  ): Promise<ISupplierLedger> {
    return this.payables.ledger(supplierId, query);
  }
}
