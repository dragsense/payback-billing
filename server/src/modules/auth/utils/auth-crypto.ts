import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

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

/** Constant-time compare of two `hashToken` digests. */
export function hashesEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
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

/** Unambiguous letters and digits — no 0/O or 1/I/L to misread off paper. */
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Backup codes as `XXXXX-XXXXX` (~50 bits each). */
export function generateRecoveryCodes(count: number): string[] {
  return Array.from({ length: count }, () => {
    const chars = Array.from(
      { length: 10 },
      () => RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)],
    ).join("");
    return `${chars.slice(0, 5)}-${chars.slice(5)}`;
  });
}

/** Same code however it was typed — case, spaces and the dash don't matter. */
export function normalizeRecoveryCode(raw: string): string {
  const chars = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return `${chars.slice(0, 5)}-${chars.slice(5)}`;
}

const SEALED_VERSION = "v1";

/** 32-byte AES key from the configured secret (any string of 32+ chars). */
function sealingKey(secret: string): Buffer {
  return Buffer.from(
    hkdfSync("sha256", secret, "", "payback-billing:two-factor", 32),
  );
}

/** AES-256-GCM: `v1:<iv>:<tag>:<ciphertext>`, base64url parts. */
export function sealSecret(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey(secret), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [
    SEALED_VERSION,
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    body.toString("base64url"),
  ].join(":");
}

/** Throws when the value was tampered with or sealed under another key. */
export function openSecret(sealed: string, secret: string): string {
  const [version, iv, tag, body] = sealed.split(":");
  if (version !== SEALED_VERSION || !iv || !tag || !body) {
    throw new Error("Unrecognised sealed secret");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    sealingKey(secret),
    Buffer.from(iv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(body, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

/** `jane@acme.com` → `j***@acme.com`. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  return `${local[0]}***@${domain}`;
}
