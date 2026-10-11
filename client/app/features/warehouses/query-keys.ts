export const warehouseKeys = {
  all: ["warehouses"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...warehouseKeys.all, "list", params] as const,
  lists: () => [...warehouseKeys.all, "list"] as const,
  /** Under `lists()`, so a change to any warehouse refreshes the pickers too. */
  options: (params: Record<string, unknown> = {}) =>
    [...warehouseKeys.lists(), "options", params] as const,
};
