export const purchaseKeys = {
  all: ["purchases"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...purchaseKeys.all, "list", params] as const,
  lists: () => [...purchaseKeys.all, "list"] as const,
  detail: (id: string) => [...purchaseKeys.all, "detail", id] as const,
  outstanding: (supplierId: string, currency = "") =>
    [...purchaseKeys.all, "outstanding", supplierId, currency] as const,
};

export const inputTaxKeys = {
  all: ["input-tax-records"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...inputTaxKeys.all, "list", params] as const,
  lists: () => [...inputTaxKeys.all, "list"] as const,
};
