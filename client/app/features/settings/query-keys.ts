export const settingsKeys = {
  all: ["settings"] as const,
  me: () => [...settingsKeys.all, "me"] as const,
  currency: () => [...settingsKeys.all, "currency"] as const,
};
