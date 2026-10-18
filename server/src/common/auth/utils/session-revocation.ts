import type { CacheService } from "../../cache";

/**
 * "Sign out of all devices" for stateless access tokens: the moment a user's
 * sessions were revoked is kept in Redis, and any access token issued before
 * it is refused. Kept only as long as an access token lives — older ones
 * are expired anyway. Own prefix, so clearing the app cache never drops it.
 * With Redis down this fails open: tokens then die at their normal expiry.
 */
const PREFIX = "auth-revoked";

export async function markSessionsRevoked(
  cache: CacheService,
  userId: string,
  accessTtlSeconds: number,
): Promise<void> {
  await cache.set(userId, Math.floor(Date.now() / 1000), {
    prefix: PREFIX,
    ttl: accessTtlSeconds,
  });
}

/** Whether an access token issued at `issuedAt` (JWT `iat`, seconds) was revoked. */
export async function isSessionRevoked(
  cache: CacheService,
  userId: string,
  issuedAt: number | undefined,
): Promise<boolean> {
  const revokedAt = await cache.get<number>(userId, { prefix: PREFIX });
  if (revokedAt == null) return false;
  // Same second counts as after: the browser that clicked signs straight back in.
  return issuedAt === undefined || issuedAt < revokedAt;
}
