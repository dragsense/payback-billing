export const supplierKeys = {
  all: ["suppliers"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...supplierKeys.all, "list", params] as const,
  lists: () => [...supplierKeys.all, "list"] as const,
  /** Under `lists()`, so a change to any supplier refreshes the pickers too. */
  options: (params: Record<string, unknown> = {}) =>
    [...supplierKeys.lists(), "options", params] as const,
  products: (supplierId: string) =>
    [...supplierKeys.all, "products", supplierId] as const,
};
