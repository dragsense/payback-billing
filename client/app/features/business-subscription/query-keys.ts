export const businessSubscriptionKeys = {
  all: ["business-subscriptions"] as const,
  portalStatus: () => [...businessSubscriptionKeys.all, "portal-status"] as const,
  current: (params: Record<string, unknown> = {}) =>
    [...businessSubscriptionKeys.all, "current", params] as const,
  histories: () => [...businessSubscriptionKeys.all, "history"] as const,
  history: (params: Record<string, unknown> = {}) =>
    [...businessSubscriptionKeys.all, "history", params] as const,
};
