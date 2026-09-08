export const productKeys = {
  all: ["products"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...productKeys.all, "list", params] as const,
  lists: () => [...productKeys.all, "list"] as const,
  detail: (id: string) => [...productKeys.all, "detail", id] as const,
};
