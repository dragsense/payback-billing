export const businessIntegrationKeys = {
  all: ["business-integrations"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...businessIntegrationKeys.all, "list", params] as const,
  lists: () => [...businessIntegrationKeys.all, "list"] as const,
};
