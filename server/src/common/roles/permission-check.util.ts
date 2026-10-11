import {
  EPermissionAction,
  type TPermissionAction,
} from "@payback-billing/contracts";

/**
 * Does this resolved permission-name set (`PermissionsService.resolveForUser`)
 * satisfy `resource:action`? Shared by `PermissionGuard` and any caller that
 * needs to gate per-resource without a route-level `@RequirePermissions`
 * (e.g. `SearchService` filtering modules it can't show).
 */
export function permissionNamesAllow(
  names: string[],
  resource: string,
  action: TPermissionAction,
): boolean {
  return [
    `${resource}:${action}`,
    `${resource}:${EPermissionAction.MANAGE}`,
    `${resource}:*`,
    `*:${action}`,
    "*:*",
  ].some((name) => names.includes(name));
}
