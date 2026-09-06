import {
  EPermissionAction,
  EResource,
  EUserLevels,
} from "@payback-billing/contracts";

const ALL_ACTIONS = Object.values(EPermissionAction);

function allResourcePermissions(): string[] {
  return Object.values(EResource).flatMap((resource) =>
    ALL_ACTIONS.map((action) => `${resource}:${action}`),
  );
}

function permsFor(...resources: EResource[]): string[] {
  return resources.flatMap((resource) =>
    ALL_ACTIONS.map((action) => `${resource}:${action}`),
  );
}

const STAFF_PERMS = [
  ...permsFor(
    EResource.SETTINGS,
    EResource.NOTIFICATIONS,
    EResource.FILES,
  ),
  `${EResource.BUSINESS}:${EPermissionAction.READ}`,
  `${EResource.SUBSCRIPTIONS}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
  `${EResource.CLIENTS}:${EPermissionAction.READ}`,
  `${EResource.CLIENTS}:${EPermissionAction.UPDATE}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.READ}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.UPDATE}`,
  `${EResource.CLIENT_SUBSCRIPTION_BILLINGS}:${EPermissionAction.READ}`,
  `${EResource.BILLINGS}:${EPermissionAction.READ}`,
  `${EResource.PRODUCTS}:${EPermissionAction.READ}`,
] as const;

const CLIENT_PERMS = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.UPDATE}`,
  `${EResource.FILES}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
] as const;

/**
 * Default privilege permission names by user level.
 * Written to `user_privileges` / `user_privilege_permissions` on create.
 * Direct `user_permissions` stay dynamic (roles / dashboard grants).
 */
export function defaultPrivilegePermissionsForLevel(
  level: EUserLevels,
): string[] {
  switch (level) {
    case EUserLevels.PLATFORM_OWNER:
      return ["*:*"];
    case EUserLevels.SUPER_ADMIN:
    case EUserLevels.ADMIN:
      return allResourcePermissions();
    case EUserLevels.STAFF:
      return [...STAFF_PERMS];
    case EUserLevels.CLIENT:
      return [...CLIENT_PERMS];
    default:
      return [];
  }
}
