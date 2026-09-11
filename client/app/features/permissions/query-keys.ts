export const permissionKeys = {
  all: ["permissions"] as const,
  options: (params: Record<string, unknown> = {}) =>
    [...permissionKeys.all, "options", params] as const,
};
