export const userKeys = {
  all: ["users"] as const,
  detail: (id: string) => [...userKeys.all, "detail", id] as const,
  twoFactor: (id: string) => [...userKeys.all, "two-factor", id] as const,
  /** The users page's list, keyed by its filters. */
  list: (params: Record<string, unknown> = {}) =>
    [...userKeys.all, "list", params] as const,
  /** The owner picker's page of results, keyed by its search. */
  picker: (params: Record<string, unknown> = {}) =>
    [...userKeys.all, "picker", params] as const,
};
