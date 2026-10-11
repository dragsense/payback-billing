export const openingStockKeys = {
  all: ["opening-stocks"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...openingStockKeys.all, "list", params] as const,
  lists: () => [...openingStockKeys.all, "list"] as const,
  detail: (id: string) => [...openingStockKeys.all, "detail", id] as const,
};
