export const businessSubscriptionKeys = {
  all: ["business-subscriptions"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...businessSubscriptionKeys.all, "list", params] as const,
  lists: () => [...businessSubscriptionKeys.all, "list"] as const,
  active: (params: Record<string, unknown> = {}) =>
    [...businessSubscriptionKeys.all, "active", params] as const,
};
