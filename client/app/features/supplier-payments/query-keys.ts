export const supplierPaymentKeys = {
  all: ["supplier-payments"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...supplierPaymentKeys.all, "list", params] as const,
  lists: () => [...supplierPaymentKeys.all, "list"] as const,
  detail: (id: string) => [...supplierPaymentKeys.all, "detail", id] as const,
};
