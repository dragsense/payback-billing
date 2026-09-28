export const userKeys = {
  all: ["users"] as const,
  detail: (id: string) => [...userKeys.all, "detail", id] as const,
  /** The owner picker's page of results, keyed by its search. */
  picker: (params: Record<string, unknown> = {}) =>
    [...userKeys.all, "picker", params] as const,
};
