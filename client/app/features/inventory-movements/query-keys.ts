export const inventoryMovementKeys = {
  all: ["inventory-movements"] as const,
  ledger: (params: Record<string, unknown> = {}) =>
    [...inventoryMovementKeys.all, "ledger", params] as const,
  balances: (params: Record<string, unknown> = {}) =>
    [...inventoryMovementKeys.all, "balances", params] as const,
};
