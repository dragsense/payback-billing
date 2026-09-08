import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  inventoryMovementListQuerySchema,
  type IInventoryMovement,
  type IPaginatedResponse,
  type TInventoryMovementListQuery,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { InventoryMovementsService } from "./inventory-movements.service";

@ApiTags("Inventory Movements")
@ApiBearerAuth("access-token")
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
}
