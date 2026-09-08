export const ownerDashboardKeys = {
  all: ["dashboard", "owner"] as const,
  stats: (_params: Record<string, unknown> = {}) =>
    [...ownerDashboardKeys.all, "stats"] as const,
};
