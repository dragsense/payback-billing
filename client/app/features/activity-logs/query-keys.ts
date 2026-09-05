export const activityLogKeys = {
  all: ["activity-logs"] as const,
  lists: () => [...activityLogKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...activityLogKeys.lists(), params] as const,
};
