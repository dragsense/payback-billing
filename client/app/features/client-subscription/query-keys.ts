export const clientSubscriptionKeys = {
  all: ["client-subscriptions"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...clientSubscriptionKeys.all, "list", params] as const,
  lists: () => [...clientSubscriptionKeys.all, "list"] as const,
  histories: () => [...clientSubscriptionKeys.all, "history"] as const,
  history: (params: Record<string, unknown> = {}) =>
    [...clientSubscriptionKeys.all, "history", params] as const,
};
