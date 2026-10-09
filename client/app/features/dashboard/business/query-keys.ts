export const businessDashboardKeys = {
  all: ["dashboard", "business"] as const,
  stats: (params: Record<string, unknown> = {}) =>
    [...businessDashboardKeys.all, "stats", params] as const,
};
