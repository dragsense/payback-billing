import {
  EPermissionAction,
  EResource,
  EUserLevels,
} from "@payback-billing/contracts";

const ALL_ACTIONS = Object.values(EPermissionAction);




const SUPER_ADMIN_PREM = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
  `${EResource.BILLINGS}:${EPermissionAction.READ}`,
  `${EResource.BUSINESS}:${EPermissionAction.READ}`,
  `${EResource.BUSINESS}:${EPermissionAction.UPDATE}`,
  `${EResource.COMPANY}:${EPermissionAction.READ}`,
  `${EResource.COMPANY}:${EPermissionAction.UPDATE}`,
  `${EResource.USERS}:${EPermissionAction.READ}`,
  `${EResource.USERS}:${EPermissionAction.UPDATE}`,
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
  // Read only: a client's company and portal user are shown on its page.
  // Editing either stays behind its own update permission (role-granted).
  `${EResource.COMPANY}:${EPermissionAction.READ}`,
  `${EResource.USERS}:${EPermissionAction.READ}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.READ}`,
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
  // Their own plans only — the service narrows every read, and every cancel
  // or suspend, to the signed-in client (see `ownClientScope`). Assigning a
  // plan needs `create`, which a client does not get.
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.READ}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.UPDATE}`,
] as const;

/**
 * Default privilege permission names by user level.
 *
 * Written to `user_privileges` / `user_privilege_permissions` on create, and
 * also applied whenever a user's permissions are resolved
 * (`PermissionsService.resolveForUser`). The second part is what makes a
 * change to these lists reach users who already exist: their stored bundle is
 * a snapshot from the day they were created and is never rewritten.
 *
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
      return ["*:*"]
    case EUserLevels.STAFF:
      return [...STAFF_PERMS];
    case EUserLevels.CLIENT:
      return [...CLIENT_PERMS];
    default:
      return [];
  }
}
