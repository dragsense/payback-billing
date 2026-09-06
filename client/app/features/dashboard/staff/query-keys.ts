export const staffDashboardKeys = {
  all: ["dashboard", "staff"] as const,
  stats: (_params: Record<string, unknown> = {}) =>
    [...staffDashboardKeys.all, "stats"] as const,
};
