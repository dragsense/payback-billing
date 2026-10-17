import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from "@nestjs/common";
import {
  EAuthMethod,
  type EResource,
  type ESubscriptionFeatures,
  type TPermissionAction,
} from "@payback-billing/contracts";
import type { UserEntity } from "../../base";

export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export type RequiredPermission = {
  resource: EResource;
  /** A base action, or one the resource declared (`EPermissionExtraAction`). */
  action: TPermissionAction;
};

export const REQUIRED_PERMISSIONS_KEY = "requiredPermissions";
export const RequirePermissions = (...permissions: RequiredPermission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/**
 * Plan features a controller or route needs (old Payback's `@RequireModule`):
 * the business's subscription must include every one, or `FeatureAccessGuard`
 * answers 403. A route-level list replaces the controller's.
 */
export const REQUIRED_FEATURES_KEY = "requiredFeatures";
export const RequireFeatures = (...features: ESubscriptionFeatures[]) =>
  SetMetadata(REQUIRED_FEATURES_KEY, features);

/**
 * Restrict which credential types may call this route.
 * Default (when omitted): JWT only — API keys must be opted in per
 * controller with `@AllowApiKey()`.
 */
export const AUTH_MODES_KEY = "authModes";
export const AuthModes = (...modes: EAuthMethod[]) =>
  SetMetadata(AUTH_MODES_KEY, modes);

/** Session JWT only — e.g. managing API keys, interactive UI routes. */
export const JwtOnly = () => AuthModes(EAuthMethod.JWT);

/**
 * Also accept a business API key here. API keys are opt-in: only the
 * modules a business may integrate with (clients, billings) carry this.
 */
export const AllowApiKey = () => AuthModes(EAuthMethod.JWT, EAuthMethod.API_KEY);

/** Machine API key only. */
export const ApiKeyOnly = () => AuthModes(EAuthMethod.API_KEY);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UserEntity | undefined =>
    context.switchToHttp().getRequest<{ user?: UserEntity }>().user,
);

/** Alias for Controllers that prefer `AuthUser` naming. */
export const AuthUser = CurrentUser;

export const CurrentAuthMethod = createParamDecorator(
  (_data: unknown, context: ExecutionContext): EAuthMethod | undefined =>
    context
      .switchToHttp()
      .getRequest<{ authMethod?: EAuthMethod }>().authMethod,
);

export const REQUIRED_USER_LEVELS_KEY = "requiredUserLevels";
export const RequireUserLevels = (...levels: number[]) =>
  SetMetadata(REQUIRED_USER_LEVELS_KEY, levels);

/** Lower numeric levels are more privileged (`EUserLevels`). */
export const MAX_USER_LEVEL_KEY = "maxUserLevel";
export const MaxUserLevel = (level: number) =>
  SetMetadata(MAX_USER_LEVEL_KEY, level);

/**
 * Exempt a route from `BusinessAccessGuard` (business subscription access
 * window check for `EUserLevels.ADMIN`) — e.g. self-service endpoints an
 * admin still needs while locked out (viewing/paying their own invoices).
 */
export const SKIP_BUSINESS_ACCESS_KEY = "skipBusinessAccess";
export const SkipBusinessAccess = () =>
  SetMetadata(SKIP_BUSINESS_ACCESS_KEY, true);
