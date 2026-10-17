import {
  EPermissionAction,
  EPermissionExtraAction,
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
  `${EResource.BUSINESS_SUBSCRIPTIONS}:${EPermissionAction.READ}`,
  `${EResource.BUSINESS}:${EPermissionAction.UPDATE}`,
  // Their own business only — the service and the route levels see to that.
  // No activate / deactivate: switching a business on or off is the platform's.
  `${EResource.BUSINESS}:${EPermissionExtraAction.IMPERSONATE}`,
  `${EResource.COMPANY}:${EPermissionAction.READ}`,
  `${EResource.COMPANY}:${EPermissionAction.UPDATE}`,
  // View and edit their own only — adding, deleting and restoring is the platform owner's.
  `${EResource.BUSINESS_INTEGRATIONS}:${EPermissionAction.READ}`,
  `${EResource.BUSINESS_INTEGRATIONS}:${EPermissionAction.UPDATE}`,
  `${EResource.PROFILES}:${EPermissionAction.MANAGE}`,
  `${EResource.CUSTOMIZATION}:${EPermissionAction.MANAGE}`,
  // Uploading and showing their portal logos (customization).
  `${EResource.FILES}:${EPermissionAction.READ}`,
  `${EResource.FILES}:${EPermissionAction.CREATE}`,
  // Their own business's keys only — `ApiKeysService.targetFor` pins them to
  // it, and creating one needs the plan's API keys feature.
  `${EResource.API_KEYS}:${EPermissionAction.READ}`,
  `${EResource.API_KEYS}:${EPermissionAction.CREATE}`,
  `${EResource.API_KEYS}:${EPermissionAction.DELETE}`,
] as const;

const STAFF_PERMS = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
] as const;

const CLIENT_PERMS = [
  `${EResource.SETTINGS}:${EPermissionAction.READ}`,
  `${EResource.SETTINGS}:${EPermissionAction.UPDATE}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.READ}`,
  `${EResource.NOTIFICATIONS}:${EPermissionAction.UPDATE}`,
  `${EResource.FILES}:${EPermissionAction.READ}`,
  `${EResource.BILLINGS}:${EPermissionAction.READ}`,
  `${EResource.DASHBOARDS}:${EPermissionAction.READ}`,
  `${EResource.COMPANY}:${EPermissionAction.READ}`,
  `${EResource.COMPANY}:${EPermissionAction.UPDATE}`,
  // Their own plans only — the service narrows every read and every cancel to
  // the signed-in client (see `ownClientScope`). `cancel` only lets them
  // reach the endpoint: the service still refuses unless the business has
  // allowed it on their record (`canCancelSubscription`). Assigning a plan
  // needs `create` and pausing one needs `suspend`; a client gets neither.
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionAction.READ}`,
  `${EResource.CLIENT_SUBSCRIPTIONS}:${EPermissionExtraAction.CANCEL}`,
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
