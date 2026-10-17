export const apiKeyKeys = {
  all: ["api-keys"] as const,
  list: (params: Record<string, unknown>) =>
    [...apiKeyKeys.all, "list", params] as const,
  availability: (params: Record<string, unknown>) =>
    [...apiKeyKeys.all, "availability", params] as const,
};
