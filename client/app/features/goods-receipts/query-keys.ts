export const goodsReceiptKeys = {
  all: ["goods-receipts"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...goodsReceiptKeys.all, "list", params] as const,
  lists: () => [...goodsReceiptKeys.all, "list"] as const,
  detail: (id: string) => [...goodsReceiptKeys.all, "detail", id] as const,
  pending: (supplierId: string) =>
    [...goodsReceiptKeys.all, "pending", supplierId] as const,
};
