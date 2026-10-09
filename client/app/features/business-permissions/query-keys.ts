export const businessPermissionKeys = {
  all: ["business-permissions"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...businessPermissionKeys.all, "list", params] as const,
};
