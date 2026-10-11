export const productKeys = {
  all: ["products"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...productKeys.all, "list", params] as const,
  lists: () => [...productKeys.all, "list"] as const,
  /** Under `lists()`, so a change to any product refreshes the pickers too. */
  options: (params: Record<string, unknown> = {}) =>
    [...productKeys.lists(), "options", params] as const,
  detail: (id: string) => [...productKeys.all, "detail", id] as const,
};
