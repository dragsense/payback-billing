/**
 * Whether a business may be used.
 *
 * Separate from its owner's `isActive`, which blocks only that login:
 * suspending the business stops the whole tenant.
 */
export enum EBusinessStatus {
  ACTIVE = "active",
  SUSPENDED = "suspended",
}
