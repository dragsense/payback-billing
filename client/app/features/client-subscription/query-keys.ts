export const clientSubscriptionKeys = {
  all: ["client-subscriptions"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...clientSubscriptionKeys.all, "list", params] as const,
  lists: () => [...clientSubscriptionKeys.all, "list"] as const,
};
