import { EUserLevels, type IAuthUser, type EResource, EPermissionAction } from "@payback-billing/contracts";

/** Fine-grained gate for a single op (UX only — server enforces too). */
export type OpPermission = {
  resource: string;
  action: string;
};

const WILDCARD = "*:*";
const MANAGE = "manage";

/**
 * The permission names sent with the session (`IAuthUser.permissions`), or
 * `null` when the server sent none — an older session shape — in which case
 * the checks below let the user through and leave refusing to the server.
 */
function sessionPermissions(
  user: IAuthUser | null | undefined,
): string[] | null {
  const names = (user as { permissions?: unknown } | null | undefined)
    ?.permissions;
  return Array.isArray(names) ? (names as string[]) : null;
}

/**
 * Does a resolved permission-name set satisfy `resource:action`? The same rule
 * as the server's `permissionNamesAllow`, so the UI hides exactly what
 * `PermissionGuard` would refuse.
 */
function namesAllow(names: string[], resource: string, action: string): boolean {
  return [
    `${resource}:${action}`,
    `${resource}:${MANAGE}`,
    `${resource}:*`,
    `*:${action}`,
    WILDCARD,
  ].some((name) => names.includes(name));
}

export function getUserPermissionNames(
  user: IAuthUser | null | undefined,
): string[] {
  return sessionPermissions(user) ?? [];
}

export function hasWildcardAccess(
  user: IAuthUser | null | undefined,
): boolean {
  if (!user) return false;
  const names = sessionPermissions(user);
  return names === null || names.includes(WILDCARD);
}

/** True when the user holds any of `actions` on `resource`. */
export function hasPermission(
  user: IAuthUser | null | undefined,
  resource: string,
  actions: string[],
): boolean {
  if (!user) return false;
  const names = sessionPermissions(user);
  if (names === null) return true;
  return actions.some((action) => namesAllow(names, resource, action));
}

export function canRunOp(
  user: IAuthUser | null | undefined,
  permission?: OpPermission,
): boolean {
  if (!permission) return true;
  return hasPermission(user, permission.resource, [permission.action]);
}


/**
 * Check if user has read permission for a resource (most common check for navigation)
 */
export function canReadResource(
  user: IAuthUser | null | undefined,
  resource: EResource
): boolean {
  return hasPermission(user, resource, [EPermissionAction.READ, EPermissionAction.MANAGE]);
}


/**
 * The server's `@RequireUserLevels` for an op: the user's level must be one
 * of the listed `EUserLevels`. No list → every level passes.
 */
export function hasAllowedUserLevel(
  user: IAuthUser | null | undefined,
  allowedUserLevels?: readonly number[],
): boolean {
  if (!allowedUserLevels?.length) return true;
  return Boolean(user) && allowedUserLevels.includes(user!.level);
}

/**
 * The server's `@RequireFeatures` for an op: the signed-in user's business
 * must have the plan feature. `subscriptionFeatures` on the session is already
 * the plan's features merged with the business's own grants and exclusions.
 *
 * Platform owner and business owner are exempt, as in `FeatureAccessGuard` —
 * they act on other businesses, whose features the session does not describe.
 */
export function hasRequiredFeature(
  user: IAuthUser | null | undefined,
  requiredFeature?: string,
): boolean {
  if (!requiredFeature) return true;
  if (!user) return false;
  if (user.level <= EUserLevels.SUPER_ADMIN) return true;
  return (user.subscriptionFeatures as string[] | undefined)?.includes(
    requiredFeature,
  ) ?? false;
}

export function canRunOpConfig(
  user: IAuthUser | null | undefined,
  op?: {
    permission?: OpPermission;
    allowedUserLevels?: readonly number[];
    requiredFeature?: string;
  },
): boolean {
  return (
    hasAllowedUserLevel(user, op?.allowedUserLevels) &&
    hasRequiredFeature(user, op?.requiredFeature) &&
    canRunOp(user, op?.permission)
  );
}
