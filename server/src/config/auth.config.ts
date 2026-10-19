import { registerAs } from "@nestjs/config";

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  return raw.toLowerCase() === "true";
}

export type AuthConfig = {
  jwtSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  accessCookieName: string;
  accessCookiePath: string;
  refreshCookieName: string;
  refreshCookiePath: string;
  cookieSecure: boolean;
  cookieSecret: string;
  publicServerPath: string;
  csrfEnabled: boolean;
  otpTtlMs: number;
  otpMaxAttempts: number;
  /**
   * Seals TOTP secrets at rest (AES-256-GCM). Kept outside the database;
   * changing it makes every enrolled authenticator app unreadable.
   */
  twoFactorEncryptionKey: string;
  /** Issuer shown in authenticator apps. */
  twoFactorIssuer: string;
  /** Accept user API keys (`X-Api-Key` or Bearer `tk_…`). */
  apiKeyEnabled: boolean;
  /** Prefix for generated secrets, e.g. `tk_`. */
  apiKeyPrefix: string;
};

export default registerAs(
  "auth",
  (): AuthConfig => {
    const publicServerPath = process.env.PUBLIC_SERVER_PATH || "/server";
    const apiPath = `${publicServerPath.replace(/\/$/, "")}/api`;
    return {
      jwtSecret: process.env.JWT_SECRET || "dev-change-me-jwt-secret",
      accessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SEC || 900),
      refreshTtlSeconds: Number(process.env.JWT_REFRESH_TTL_SEC || 604800),
      accessCookieName: process.env.ACCESS_COOKIE_NAME || "access_token",
      accessCookiePath: process.env.ACCESS_COOKIE_PATH || apiPath,
      refreshCookieName: process.env.REFRESH_COOKIE_NAME || "refresh_token",
      refreshCookiePath:
        process.env.REFRESH_COOKIE_PATH || `${apiPath}/auth`,
      cookieSecure: process.env.NODE_ENV === "production",
      cookieSecret: process.env.COOKIE_SECRET || "",
      publicServerPath,
      csrfEnabled: process.env.CSRF_ENABLED !== "false",
      otpTtlMs: Number(process.env.OTP_TTL_MS || 300_000),
      otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
      // Required in every environment (env validation enforces it) — there is
      // no built-in key, so a missing one fails at startup.
      twoFactorEncryptionKey: process.env.TWO_FACTOR_ENCRYPTION_KEY ?? "",
      twoFactorIssuer:
        process.env.TWO_FACTOR_ISSUER || process.env.APP_NAME || "Payback Billing",
      apiKeyEnabled: parseBool(process.env.AUTH_API_KEY_ENABLED, true),
      apiKeyPrefix: process.env.AUTH_API_KEY_PREFIX ?? "tk_",
    };
  },
);
