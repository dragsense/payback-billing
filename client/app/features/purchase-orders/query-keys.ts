export const purchaseOrderKeys = {
  all: ["purchase-orders"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...purchaseOrderKeys.all, "list", params] as const,
  lists: () => [...purchaseOrderKeys.all, "list"] as const,
  detail: (id: string) => [...purchaseOrderKeys.all, "detail", id] as const,
  pending: (supplierId: string) =>
    [...purchaseOrderKeys.all, "pending", supplierId] as const,
};
