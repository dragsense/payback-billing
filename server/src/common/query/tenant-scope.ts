import { EUserLevels } from "@payback-billing/contracts";
import type {
  ObjectLiteral,
  Repository,
  SelectQueryBuilder,
} from "typeorm";
import { RequestContext } from "../context";
import type { AccessScope } from "./entity-query.types";

function columnNames<Entity extends ObjectLiteral>(
  repo: Repository<Entity>,
): Set<string> {
  return new Set(repo.metadata.columns.map((c) => c.propertyName));
}

/**
 * Levels that see every row in the current tenant (skip default owner ACL).
 * Isolation is still `tenantId` from RequestContext — never cross-tenant.
 *
 * - PLATFORM_OWNER / SUPER_ADMIN — platform operators
 * - ADMIN — business admin who owns/runs the business
 *
 * STAFF / MEMBER stay owner-scoped (`createdByUserId`).
 */
const SKIP_DEFAULT_OWNER_LEVELS: ReadonlySet<EUserLevels> = new Set([
  EUserLevels.PLATFORM_OWNER,
  EUserLevels.ADMIN,
]);

/** True when default `createdByUserId` owner ACL should not be applied. */
export function skipsDefaultOwnerAccess(
  level: EUserLevels | undefined | null,
): boolean {
  return level != null && SKIP_DEFAULT_OWNER_LEVELS.has(level);
}

/**
 * Always filter by `tenantId` from RequestContext when the entity has that
 * column. Not an AccessScope — every request is tenant-bound; callers never
 * pass other tenants.
 */
export function applyTenantScope<Entity extends ObjectLiteral>(
  qb: SelectQueryBuilder<Entity>,
  repo: Repository<Entity>,
  alias: string,
): void {
  if (!columnNames(repo).has("tenantId")) return;
  const tenantId = RequestContext.get("tenantId");
  // Every request carries a tenant; code that reads across tenants (seeds,
  // jobs) says so with `skipTenantScope`.
  if (!tenantId) {
    throw new Error(
      `No tenant in context for a tenant-scoped query on "${alias}" — pass skipTenantScope for cross-tenant reads`,
    );
  }
  qb.andWhere(`${alias}.tenantId = :__tenantScopeId`, {
    __tenantScopeId: String(tenantId),
  });
}

/**
 * Default row ACL: owner (`createdByUserId`) for STAFF / MEMBER.
 * Platform owner, super admin, and business admin skip owner — they already
 * see only the current tenant via `applyTenantScope`.
 * Tables without `createdByUserId` stay unscoped at the owner layer.
 */
export function resolveDefaultOwnerScope<Entity extends ObjectLiteral>(
  repo: Repository<Entity>,
  userLevel?: number,
  userId?: string,
): AccessScope | undefined {
  if (!columnNames(repo).has("createdByUserId")) return undefined;

 
  if (!userId) {
    return undefined;
  }

  if (skipsDefaultOwnerAccess(userLevel)) {
    return undefined;
  }

  return { type: "owner", userId: String(userId) };
}

/**
 * Row ACL for a query:
 * - If caller passes `access`, that replaces the default owner scope
 *   (e.g. a feature that scopes rows by `recipientId` or `userId`).
 * - Otherwise apply default owner for non-admins.
 */
export function resolveAccessScopes<Entity extends ObjectLiteral>(
  repo: Repository<Entity>,
  access: AccessScope | AccessScope[] | ((userLevel: number, userId?: string) => AccessScope | AccessScope[]) | undefined,
): AccessScope[] | undefined {

  const userLevel = RequestContext.get("userLevel");
  const userId = RequestContext.get("userId");

  if (access !== undefined) {

    const resolved =
      typeof access === 'function' ? access(userLevel ?? -1, userId) : access;

    const list = Array.isArray(resolved) ? resolved : [resolved];
    return list.length ? list : undefined;
  }
  const owner = resolveDefaultOwnerScope(repo, userLevel, userId);
  return owner ? [owner] : undefined;
}
