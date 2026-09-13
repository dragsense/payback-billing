export const scheduleKeys = {
  all: ["schedules"] as const,
  lists: () => [...scheduleKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...scheduleKeys.lists(), params] as const,
  detail: (id: string) => [...scheduleKeys.all, "detail", id] as const,
};
