export const clientDashboardKeys = {
  all: ["dashboard", "client"] as const,
  stats: (_params: Record<string, unknown> = {}) =>
    [...clientDashboardKeys.all, "stats"] as const,
};
