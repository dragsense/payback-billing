export const receivableKeys = {
  all: ["receivables"] as const,
  aging: (params: Record<string, unknown> = {}) =>
    [...receivableKeys.all, "aging", params] as const,
  ledger: (params: Record<string, unknown> = {}) =>
    [...receivableKeys.all, "ledger", params] as const,
};
