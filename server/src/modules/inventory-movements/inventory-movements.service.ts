import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  filtersFromListSchema,
  inventoryMovementListQuerySchema,
  stockBalanceListQuerySchema,
  type IInventoryMovement,
  type IPaginatedResponse,
  type IStockBalance,
  type TInventoryMovementListQuery,
  type TStockBalanceListQuery,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { AccessScope, EntityQueryConfig } from "../../common/query";
import { InventoryMovementEntity, StockBalanceEntity } from "./entities";

/** What a ledger or balance row is shown with. */
const PLACE_RELATIONS = ["product", "warehouse", "location", "batch"];

export const INVENTORY_MOVEMENT_QUERY: EntityQueryConfig = {
  alias: "inventoryMovement",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "occurredAt"],
  defaultSort: { field: "occurredAt", order: "DESC" },
  filters: filtersFromListSchema(inventoryMovementListQuerySchema),
};

export const STOCK_BALANCE_QUERY: EntityQueryConfig = {
  alias: "stockBalance",
  searchable: ["product.name", "product.sku"],
  sortable: ["updatedAt", "quantity"],
  defaultSort: { field: "updatedAt", order: "DESC" },
  filters: filtersFromListSchema(stockBalanceListQuerySchema),
};

/**
 * Reading the stock ledger and the balances it adds up to. Nothing here
 * writes: stock only changes through `StockLedgerService`, called by the
 * document that moves it.
 */
@Injectable()
export class InventoryMovementsService implements OnModuleInit {
  private readonly entity: IBoundEntityService<InventoryMovementEntity>;
  private readonly balanceEntity: IBoundEntityService<StockBalanceEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      InventoryMovementEntity,
      INVENTORY_MOVEMENT_QUERY,
    );
    this.balanceEntity = this.entityService.bind(
      StockBalanceEntity,
      STOCK_BALANCE_QUERY,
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

  /** The stock ledger, newest first. */
  list(
    query: TInventoryMovementListQuery,
  ): Promise<IPaginatedResponse<IInventoryMovement>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? PLACE_RELATIONS },
      { access: [] },
    ) as Promise<IPaginatedResponse<IInventoryMovement>>;
  }

  /** Stock in hand — one row per product, warehouse, rack and batch. */
  listBalances(
    query: TStockBalanceListQuery,
  ): Promise<IPaginatedResponse<IStockBalance>> {
    const { inStockOnly, ...rest } = query;
    // Compares against a literal, so it goes in as a scope rather than a
    // declared filter.
    const access: AccessScope[] = inStockOnly
      ? [
          {
            type: "custom",
            apply: (qb, alias) => qb.andWhere(`${alias}.quantity <> 0`),
          },
        ]
      : [];
    return this.balanceEntity.list(
      { ...rest, _relations: rest._relations ?? PLACE_RELATIONS },
      { access },
    ) as Promise<IPaginatedResponse<IStockBalance>>;
  }
}
