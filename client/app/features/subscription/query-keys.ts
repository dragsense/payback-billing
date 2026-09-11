export const subscriptionKeys = {
  all: ["subscriptions"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...subscriptionKeys.all, "list", params] as const,
  lists: () => [...subscriptionKeys.all, "list"] as const,
  plans: (params: Record<string, unknown> = {}) =>
    [...subscriptionKeys.lists(), "plans", params] as const,
  detail: (id: string) => [...subscriptionKeys.all, "detail", id] as const,
};
