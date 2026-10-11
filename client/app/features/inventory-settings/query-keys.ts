export const inventorySettingsKeys = {
  all: ["inventory-settings"] as const,
  current: () => [...inventorySettingsKeys.all, "current"] as const,
};
