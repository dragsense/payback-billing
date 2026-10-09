export const staffDashboardKeys = {
  all: ["dashboard", "staff"] as const,
  stats: (params: Record<string, unknown> = {}) =>
    [...staffDashboardKeys.all, "stats", params] as const,
};
