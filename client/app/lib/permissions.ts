import type { IAuthUser } from "@payback-billing/contracts";

/** Fine-grained gate for a single op (UX only — server enforces too). */
export type OpPermission = {
  resource: string;
  action: string;
};

export function getUserPermissionNames(
  _user: IAuthUser | null | undefined,
): string[] {
  return [];
}

export function hasWildcardAccess(
  user: IAuthUser | null | undefined,
): boolean {
  return Boolean(user);
}

export function hasPermission(
  user: IAuthUser | null | undefined,
  _resource: string,
  _actions: string[],
): boolean {
  return Boolean(user);
}

export function canRunOp(
  user: IAuthUser | null | undefined,
  permission?: OpPermission,
): boolean {
  if (!permission) return true;
  return Boolean(user);
}

export function canRunOpConfig(
  user: IAuthUser | null | undefined,
  op?: { permission?: OpPermission },
): boolean {
  return canRunOp(user, op?.permission);
}
