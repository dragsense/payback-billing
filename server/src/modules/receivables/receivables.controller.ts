import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  EPermissionAction,
  EResource,
  clientLedgerQuerySchema,
  receivablesAgingQuerySchema,
  type IClientLedger,
  type IReceivablesAging,
  type TClientLedgerQuery,
  type TReceivablesAgingQuery,
} from "@payback-billing/contracts";
import { RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ReceivablesService } from "./receivables.service";

@ApiTags("Receivables")
@ApiBearerAuth("access-token")
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("receivables")
export class ReceivablesController {
  constructor(private readonly receivables: ReceivablesService) {}

  /** Unpaid invoices by client and age (not due, 0–30, 31–60, 61–90, 90+). */
  @Get("aging")
  @RequirePermissions({
    resource: EResource.RECEIVABLES,
    action: EPermissionAction.READ,
  })
  aging(
    @Query(new ZodValidationPipe(receivablesAgingQuerySchema))
    query: TReceivablesAgingQuery,
  ): Promise<IReceivablesAging> {
    return this.receivables.aging(query);
  }

  /** One client's ledger with a running balance. */
  @Get("companies/:companyId/ledger")
  @RequirePermissions({
    resource: EResource.RECEIVABLES,
    action: EPermissionAction.READ,
  })
  ledger(
    @Param("companyId", ParseUUIDPipe) companyId: string,
    @Query(new ZodValidationPipe(clientLedgerQuerySchema))
    query: TClientLedgerQuery,
  ): Promise<IClientLedger> {
    return this.receivables.ledger(companyId, query);
  }
}
