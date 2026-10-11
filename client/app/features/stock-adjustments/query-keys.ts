export const stockAdjustmentKeys = {
  all: ["stock-adjustments"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...stockAdjustmentKeys.all, "list", params] as const,
  lists: () => [...stockAdjustmentKeys.all, "list"] as const,
  detail: (id: string) => [...stockAdjustmentKeys.all, "detail", id] as const,
};
