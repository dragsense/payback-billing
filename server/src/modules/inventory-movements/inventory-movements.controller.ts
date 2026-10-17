import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  inventoryMovementListQuerySchema,
  stockBalanceListQuerySchema,
  type IInventoryMovement,
  type IPaginatedResponse,
  type IStockBalance,
  type TInventoryMovementListQuery,
  type TStockBalanceListQuery,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { InventoryMovementsService } from "./inventory-movements.service";

@ApiTags("Inventory Movements")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("inventory-movements")
export class InventoryMovementsController {
  constructor(private readonly movements: InventoryMovementsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.INVENTORY_MOVEMENTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(inventoryMovementListQuerySchema))
    query: TInventoryMovementListQuery,
  ): Promise<IPaginatedResponse<IInventoryMovement>> {
    return this.movements.list(query);
  }

  /** Stock in hand — the balances the ledger adds up to. */
  @Get("balances")
  @RequirePermissions({
    resource: EResource.INVENTORY_MOVEMENTS,
    action: EPermissionAction.READ,
  })
  listBalances(
    @Query(new ZodValidationPipe(stockBalanceListQuerySchema))
    query: TStockBalanceListQuery,
  ): Promise<IPaginatedResponse<IStockBalance>> {
    return this.movements.listBalances(query);
  }
}
