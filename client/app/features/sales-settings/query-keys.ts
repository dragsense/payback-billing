export const salesSettingsKeys = {
  all: ["sales-settings"] as const,
  current: () => [...salesSettingsKeys.all, "current"] as const,
};
