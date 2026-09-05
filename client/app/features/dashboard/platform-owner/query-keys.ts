export const platformOwnerDashboardKeys = {
  all: ["dashboard", "platform-owner"] as const,
  stats: (params: Record<string, unknown>) =>
    [...platformOwnerDashboardKeys.all, "stats", params] as const,
};
