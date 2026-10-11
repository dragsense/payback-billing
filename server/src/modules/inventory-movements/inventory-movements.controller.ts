import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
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
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { InventoryMovementsService } from "./inventory-movements.service";

@ApiTags("Inventory Movements")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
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
