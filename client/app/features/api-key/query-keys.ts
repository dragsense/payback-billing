export const apiKeyKeys = {
  all: ["api-keys", "admin"] as const,
  list: (params: Record<string, unknown>) =>
    [...apiKeyKeys.all, "list", params] as const,
};
