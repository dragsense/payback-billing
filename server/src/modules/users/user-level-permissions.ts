import {
  EPermissionAction,
  EResource,
  EUserLevels,
} from "@payback-billing/contracts";

const ALL_ACTIONS = Object.values(EPermissionAction);


function permsFor(...resources: EResource[]): string[] {
  return resources.flatMap((resource) =>
    ALL_ACTIONS.map((action) => `${resource}:${action}`),
  );
}

const ADMIN_PERMS = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.CLIENTS}:${EPermissionAction.MANAGE}`,
  // Editing a client user's personal details from the client detail page.
  `${EResource.PROFILES}:${EPermissionAction.MANAGE}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.MANAGE}`,
  `${EResource.CLIENT_SUBSCRIPTION_PLANS}:${EPermissionAction.MANAGE}`,
  `${EResource.CUSTOMIZATION}:${EPermissionAction.MANAGE}`,
  `${EResource.ROLES}:${EPermissionAction.MANAGE}`,
]

const SUPER_ADMIN_PREM = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
  `${EResource.BILLINGS}:${EPermissionAction.READ}`,
  `${EResource.BUSINESS_INTEGRATIONS}:${EPermissionAction.MANAGE}`,
  `${EResource.PROFILES}:${EPermissionAction.MANAGE}`,
  `${EResource.CUSTOMIZATION}:${EPermissionAction.MANAGE}`,
] as const;

const STAFF_PERMS = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
  `${EResource.CLIENTS}:${EPermissionAction.READ}`,
  `${EResource.CLIENTS}:${EPermissionAction.UPDATE}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.READ}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.UPDATE}`,
  `${EResource.CLIENT_SUBSCRIPTION_PLANS}:${EPermissionAction.READ}`,
  `${EResource.BILLINGS}:${EPermissionAction.READ}`,
  `${EResource.PRODUCTS}:${EPermissionAction.READ}`,
] as const;

const CLIENT_PERMS = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.UPDATE}`,
  `${EResource.FILES}:${EPermissionAction.READ}`,
  `${EResource.BILLINGS}:${EPermissionAction.READ}`,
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
      return [...SUPER_ADMIN_PREM];
    case EUserLevels.ADMIN:
      return [...ADMIN_PERMS]
    case EUserLevels.STAFF:
      return [...STAFF_PERMS];
    case EUserLevels.CLIENT:
      return [...CLIENT_PERMS];
    default:
      return [];
  }
}
