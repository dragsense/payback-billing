import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EInventoryMovementType,
  EResource,
  type IInventoryMovement,
  type IPaginatedResponse,
  type TInventoryMovementListQuery,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { InventoryMovementEntity } from "./entities";

export const INVENTORY_MOVEMENT_QUERY: EntityQueryConfig = {
  alias: "inventoryMovement",
  searchable: ["notes"],
  sortable: ["createdAt", "occurredAt"],
  defaultSort: { field: "occurredAt", order: "DESC" },
  filters: {
    productId: { type: "eq", column: "productId" },
    type: { type: "eq", column: "type" },
  },
};

@Injectable()
export class InventoryMovementsService implements OnModuleInit {
  private readonly entity: IBoundEntityService<InventoryMovementEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      InventoryMovementEntity,
      INVENTORY_MOVEMENT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.INVENTORY_MOVEMENTS);
    ActivityLogRegistry.register({
      module: "inventory-movements",
      endpoints: ["/api/inventory-movements"],
      methods: [],
    });
  }

  list(
    query: TInventoryMovementListQuery,
  ): Promise<IPaginatedResponse<IInventoryMovement>> {
    return this.entity.list(query, { access: [] });
  }

  /** Recorded by ProductsService/PurchasesService/BillingsService — never directly editable. */
  record(input: {
    productId: string;
    type: EInventoryMovementType;
    quantity: number;
    referenceType?: string | null;
    referenceId?: string | null;
    notes?: string | null;
  }): Promise<InventoryMovementEntity> {
    return this.entity.create({
      productId: input.productId,
      type: input.type,
      quantity: Math.abs(input.quantity),
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      notes: input.notes ?? null,
      occurredAt: new Date(),
    });
  }
}
