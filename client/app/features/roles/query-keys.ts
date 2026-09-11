export const roleKeys = {
  all: ["roles"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...roleKeys.all, "list", params] as const,
  lists: () => [...roleKeys.all, "list"] as const,
  options: (params: Record<string, unknown> = {}) =>
    [...roleKeys.lists(), "options", params] as const,
  detail: (id: string) => [...roleKeys.all, "detail", id] as const,
};
