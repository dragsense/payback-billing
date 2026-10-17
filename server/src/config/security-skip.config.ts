import { registerAs } from "@nestjs/config";

/**
 * Path patterns that skip CSRF / response encryption.
 * Matched against Nest paths (with global `/api` prefix).
 *
 * Optional env (comma-separated):
 * CSRF_SKIP_PATHS=/api/webhooks/.+
 * CSRF_PROTECTED_PATHS=^/api/auth/
 */
export type SecuritySkipConfig = {
  csrfSkipPaths: RegExp[];
  csrfProtectedPaths: RegExp[];
  encryptionSkipPaths: RegExp[];
};

function compilePatterns(patterns: string[]): RegExp[] {
  return patterns
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      try {
        return new RegExp(p);
      } catch {
        return new RegExp(`^${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
      }
    });
}

function fromEnv(key: string): string[] {
  const raw = process.env[key];
  if (!raw?.trim()) return [];
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

export const DEFAULT_CSRF_SKIP_PATHS = [
  "^/api/health/?$",
  "^/api/docs",
  "^/api/docs-json",
  "^/api/swagger-docs",
  "^/api/queues",
  "^/api/auth/csrf/?$",
  "^/api/auth/login/?$",
  "^/api/auth/email-login/?$",
  "^/api/auth/verify-otp/?$",
  "^/api/auth/forgot-password/?$",
  "^/api/auth/reset-password/?$",
  "^/api/auth/resend-otp/?$",
  "^/api/auth/2fa/email/?$",
  "^/api/auth/2fa/verify/?$",
  "^/api/contact/?$",
];

export const DEFAULT_CSRF_PROTECTED_PATHS = [
  "^/api/auth/refresh/?$",
  "^/api/auth/logout/?$",
];

export const DEFAULT_ENCRYPTION_SKIP_PATHS = [
  "^/api/?$",
  "^/api/health",
  "^/api/docs",
  "^/api/docs-json",
  "^/api/swagger-docs",
  "^/api/auth/csrf/?$",
  "^/api/auth/login/?$",
  "^/api/auth/email-login/?$",
  "^/api/auth/verify-otp/?$",
  "^/api/auth/forgot-password/?$",
  "^/api/auth/reset-password/?$",
  "^/api/auth/resend-otp/?$",
  "^/api/auth/2fa/email/?$",
  "^/api/auth/2fa/verify/?$",
  "^/api/contact/?$",
  "^/api/auth/refresh/?$",
  "^/api/auth/logout/?$",
  "^/api/auth/me/?$",
  "^/api/cache/",
  "^/api/queues",
];

export default registerAs(
  "securitySkip",
  (): SecuritySkipConfig => {
    const csrfProtectedEnv = fromEnv("CSRF_PROTECTED_PATHS");
    return {
      csrfSkipPaths: compilePatterns([
        ...DEFAULT_CSRF_SKIP_PATHS,
        ...fromEnv("CSRF_SKIP_PATHS"),
      ]),
      csrfProtectedPaths: compilePatterns(
        csrfProtectedEnv.length
          ? csrfProtectedEnv
          : DEFAULT_CSRF_PROTECTED_PATHS,
      ),
      encryptionSkipPaths: compilePatterns([
        ...DEFAULT_ENCRYPTION_SKIP_PATHS,
        ...fromEnv("ENCRYPTION_SKIP_PATHS"),
      ]),
    };
  },
);

export function matchesSecurityPath(
  requestPath: string,
  patterns: RegExp[],
): boolean {
  const path = requestPath.split("?")[0] ?? requestPath;
  return patterns.some((pattern) => pattern.test(path));
}

export function requestPathFromUrl(
  originalUrl: string | undefined,
  path: string,
): string {
  return (
    (typeof originalUrl === "string" ? originalUrl.split("?")[0] : undefined) ??
    path
  );
}
