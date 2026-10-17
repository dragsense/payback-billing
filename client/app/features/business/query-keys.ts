export const businessKeys = {
  all: ["businesses"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...businessKeys.all, "list", params] as const,
  lists: () => [...businessKeys.all, "list"] as const,
  detail: (id: string) => [...businessKeys.all, "detail", id] as const,
  admin: (id: string) => [...businessKeys.all, "admin", id] as const,
};
