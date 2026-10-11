export const staffKeys = {
  all: ["staff"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...staffKeys.all, "list", params] as const,
  lists: () => [...staffKeys.all, "list"] as const,
  detail: (id: string) => [...staffKeys.all, "detail", id] as const,
  slips: () => [...staffKeys.all, "slip"] as const,
  slip: (params: Record<string, unknown> = {}) =>
    [...staffKeys.slips(), params] as const,
};
