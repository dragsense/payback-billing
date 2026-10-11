export const landedCostKeys = {
  all: ["landed-costs"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...landedCostKeys.all, "list", params] as const,
  lists: () => [...landedCostKeys.all, "list"] as const,
  detail: (id: string) => [...landedCostKeys.all, "detail", id] as const,
};
