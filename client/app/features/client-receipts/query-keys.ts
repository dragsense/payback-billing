export const clientReceiptKeys = {
  all: ["client-receipts"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...clientReceiptKeys.all, "list", params] as const,
  lists: () => [...clientReceiptKeys.all, "list"] as const,
  detail: (id: string) => [...clientReceiptKeys.all, "detail", id] as const,
};
