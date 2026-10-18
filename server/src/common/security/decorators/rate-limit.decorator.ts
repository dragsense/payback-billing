import { SetMetadata } from "@nestjs/common";

/**
 * One limit: at most `limit` requests per `windowSec`, counted per
 * `by` — the client IP, or the email in the body (an account, whoever
 * is asking), or both together.
 */
export type RateLimitRule = {
  limit: number;
  windowSec: number;
  by: "ip" | "email" | "ip+email";
};

export const RATE_LIMIT_KEY = "rateLimit";

/** Route limits, checked on top of the global per-IP limit (`RateLimitGuard`). */
export const RateLimit = (...rules: RateLimitRule[]) =>
  SetMetadata(RATE_LIMIT_KEY, rules);
