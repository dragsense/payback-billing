import { createHash, randomBytes, randomInt } from "node:crypto";

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/** Alias used by API keys (same SHA-256 as refresh tokens). */
export const hashAuthSecret = hashToken;

export function generateOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * Generate a user API key: `{prefix}{8hex}_{secret}`.
 * Example: `tk_a1b2c3d4_xK9…`
 */
export function generateApiKey(prefix: string): {
  raw: string;
  keyPrefix: string;
} {
  const normalized = prefix.endsWith("_") ? prefix : `${prefix}_`;
  const idPart = randomBytes(4).toString("hex");
  const secret = randomBytes(32).toString("base64url");
  const keyPrefix = `${normalized}${idPart}`;
  return { raw: `${keyPrefix}_${secret}`, keyPrefix };
}

