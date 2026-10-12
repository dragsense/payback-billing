export const cashAccountKeys = {
  all: ["cash-accounts"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...cashAccountKeys.all, "list", params] as const,
  lists: () => [...cashAccountKeys.all, "list"] as const,
  options: (params: Record<string, unknown> = {}) =>
    [...cashAccountKeys.all, "options", params] as const,
  book: (params: Record<string, unknown> = {}) =>
    [...cashAccountKeys.all, "book", params] as const,
};
