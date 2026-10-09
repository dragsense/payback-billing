/**
 * The per-level default permissions now live beside the permission service,
 * which applies them when resolving a user's permissions — edit them there:
 * `server/src/common/roles/level-permissions.ts`.
 */
export { defaultPrivilegePermissionsForLevel } from "../../common/roles/level-permissions";
