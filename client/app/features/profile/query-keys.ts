export const profileKeys = {
  all: ["profiles"] as const,
  mine: () => [...profileKeys.all, "me"] as const,
  byUser: (userId: string) => [...profileKeys.all, "user", userId] as const,
};
