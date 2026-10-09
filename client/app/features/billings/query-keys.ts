export const billingKeys = {
  all: ["billings"] as const,
  lists: () => [...billingKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...billingKeys.lists(), params] as const,
  detail: (id: string) => [...billingKeys.all, "detail", id] as const,
  exchangeRate: (from: string, to: string) =>
    ["exchange-rates", from, to] as const,
  enabledIntegrations: () =>
    [...billingKeys.all, "integrations", "enabled"] as const,
  integrations: (id: string) =>
    [...billingKeys.all, "integrations", id] as const,
  history: (id: string, params: Record<string, unknown> = {}) =>
    [...billingKeys.all, "history", id, params] as const,
  outstanding: (params: Record<string, unknown> = {}) =>
    [...billingKeys.all, "outstanding", params] as const,
  collected: (params: Record<string, unknown> = {}) =>
    [...billingKeys.all, "collected", params] as const,
};

export const billingBackupKeys = {
  all: ["billing-backups"] as const,
  lists: () => [...billingBackupKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...billingBackupKeys.lists(), params] as const,
};
