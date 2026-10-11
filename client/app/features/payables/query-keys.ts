export const payableKeys = {
  all: ["payables"] as const,
  aging: (params: Record<string, unknown> = {}) =>
    [...payableKeys.all, "aging", params] as const,
  ledger: (params: Record<string, unknown> = {}) =>
    [...payableKeys.all, "ledger", params] as const,
};
