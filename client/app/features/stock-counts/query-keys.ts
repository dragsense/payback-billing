export const stockCountKeys = {
  all: ["stock-counts"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...stockCountKeys.all, "list", params] as const,
  lists: () => [...stockCountKeys.all, "list"] as const,
  detail: (id: string) => [...stockCountKeys.all, "detail", id] as const,
};
