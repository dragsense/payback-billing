import { EPermissionAction, EResource } from "@payback-billing/contracts";
import { pickDefined } from "~/lib/api";
import type { OpConfig } from "~/ops";
import { inventoryMovementsService } from "../api";
import { inventoryMovementKeys } from "../query-keys";
import { StockBalanceList } from "../list/stock-balance-list";
import { StockLedgerList } from "../list/stock-ledger-list";

const paging = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
});

/** Both ops only read — the ledger is written by the documents that move stock. */
export const inventoryMovementOpsCore = {
  listStockLedger: {
    kind: "query" as const,
    permission: {
      resource: EResource.INVENTORY_MOVEMENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: inventoryMovementKeys.ledger,
    invalidateKey: inventoryMovementKeys.all,
    fetch: (params: Record<string, unknown>) =>
      inventoryMovementsService.list({
        ...paging(params),
        ...pickDefined(params, ["productId", "warehouseId", "type"]),
        occurredAt: params.occurredAt as never,
      }),
    component: StockLedgerList,
    auto: false,
  },
  listStockBalances: {
    kind: "query" as const,
    permission: {
      resource: EResource.INVENTORY_MOVEMENTS,
      action: EPermissionAction.READ,
    },
    // Opens on what is actually there; the switch shows emptied places too.
    initialParams: { page: 1, limit: 20, inStockOnly: true },
    queryKey: inventoryMovementKeys.balances,
    invalidateKey: inventoryMovementKeys.all,
    fetch: (params: Record<string, unknown>) =>
      inventoryMovementsService.listBalances({
        ...paging(params),
        ...pickDefined(params, ["productId", "warehouseId"]),
        inStockOnly: params.inStockOnly === true || undefined,
      }),
    component: StockBalanceList,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
