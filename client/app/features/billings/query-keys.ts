export const billingKeys = {
  all: ["billings"] as const,
  lists: () => [...billingKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...billingKeys.lists(), params] as const,
};
