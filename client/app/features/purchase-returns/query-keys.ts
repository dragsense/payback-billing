export const purchaseReturnKeys = {
  all: ["purchase-returns"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...purchaseReturnKeys.all, "list", params] as const,
  lists: () => [...purchaseReturnKeys.all, "list"] as const,
  detail: (id: string) => [...purchaseReturnKeys.all, "detail", id] as const,
};
