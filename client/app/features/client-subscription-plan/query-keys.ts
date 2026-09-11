export const clientSubscriptionPlanKeys = {
  all: ["client-subscription-plans"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...clientSubscriptionPlanKeys.all, "list", params] as const,
  lists: () => [...clientSubscriptionPlanKeys.all, "list"] as const,
  options: (params: Record<string, unknown> = {}) =>
    [...clientSubscriptionPlanKeys.lists(), "options", params] as const,
};
