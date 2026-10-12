/** Under `billings`, so anything that invalidates the billings refreshes these too. */
export const salesReturnKeys = {
  all: ["billings", "sales-returns"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...salesReturnKeys.all, "list", params] as const,
  lists: () => [...salesReturnKeys.all, "list"] as const,
  invoices: (params: Record<string, unknown> = {}) =>
    [...salesReturnKeys.all, "invoices", params] as const,
  returnable: (params: Record<string, unknown> = {}) =>
    [...salesReturnKeys.all, "returnable", params] as const,
};
