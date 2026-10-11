import type {
  IInventoryMovement,
  IPaginatedResponse,
  IStockBalance,
  TInventoryMovementListQuery,
  TStockBalanceListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Read-only: stock changes through documents, never through this API. */
class InventoryMovementsService extends BaseService<IInventoryMovement> {
  constructor() {
    super("/inventory-movements");
  }

  /** The stock ledger, newest first. */
  list(query: Partial<TInventoryMovementListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IInventoryMovement>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IInventoryMovement>>;
  }

  /** Stock in hand — one row per product, warehouse, rack and batch. */
  listBalances(query: Partial<TStockBalanceListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IStockBalance>(
      { page, limit, ...rest },
      "/balances",
    ) as Promise<IPaginatedResponse<IStockBalance>>;
  }
}

export const inventoryMovementsService = new InventoryMovementsService();
