export const clientReceiptKeys = {
  all: ["client-receipts"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...clientReceiptKeys.all, "list", params] as const,
  lists: () => [...clientReceiptKeys.all, "list"] as const,
  advances: (companyId: string, currency = "") =>
    [...clientReceiptKeys.all, "advances", companyId, currency] as const,
  detail: (id: string) => [...clientReceiptKeys.all, "detail", id] as const,
  collected: (params: Record<string, unknown> = {}) =>
    [...clientReceiptKeys.all, "collected", params] as const,
};
