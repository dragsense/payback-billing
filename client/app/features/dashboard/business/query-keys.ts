export const businessDashboardKeys = {
  all: ["dashboard", "business"] as const,
  stats: (_params: Record<string, unknown> = {}) =>
    [...businessDashboardKeys.all, "stats"] as const,
};
