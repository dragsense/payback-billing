import type { NextFunction, Request, Response } from "express";
import { randomBytes } from "crypto";

export const CSRF_COOKIE_NAME = "csrf_token";
export const CSRF_HEADER_NAME = "x-csrf-token";

export type CsrfOptions = {
  enabled: boolean;
  cookieSecret?: string;
  secure: boolean;
  /** Browser path prefix (gateway), e.g. `/server`. */
  publicServerPath: string;
  protectedPaths?: RegExp[];
};

export function createCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

export function readCsrfCookie(req: Request): string | undefined {
  const signed = (req as Request & { signedCookies?: Record<string, string> })
    .signedCookies?.[CSRF_COOKIE_NAME];
  if (typeof signed === "string" && signed) return signed;
  const plain = (req.cookies as Record<string, string> | undefined)?.[
    CSRF_COOKIE_NAME
  ];
  return typeof plain === "string" ? plain : undefined;
}

function csrfCookiePath(publicServerPath: string): string {
  return (publicServerPath || "/server").replace(/\/$/, "") || "/server";
}

export function setCsrfCookie(
  res: Response,
  token: string,
  options: Pick<CsrfOptions, "cookieSecret" | "secure" | "publicServerPath">,
): void {
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: options.secure,
    path: csrfCookiePath(options.publicServerPath),
    signed: Boolean(options.cookieSecret),
  });
}

export function clearCsrfCookie(
  res: Response,
  options: Pick<CsrfOptions, "cookieSecret" | "secure" | "publicServerPath">,
): void {
  res.clearCookie(CSRF_COOKIE_NAME, {
    path: csrfCookiePath(options.publicServerPath),
    httpOnly: true,
    sameSite: "lax",
    secure: options.secure,
    signed: Boolean(options.cookieSecret),
  });
}

/** Double-submit cookie CSRF for refresh / logout (template pattern). */
export function csrfMiddleware(options: CsrfOptions) {
  const protectedPaths = options.protectedPaths ?? [
    /^\/auth\/refresh\/?$/,
    /^\/auth\/logout\/?$/,
  ];

  return (req: Request, res: Response, next: NextFunction) => {
    if (!options.enabled) return next();

    const method = req.method.toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      return next();
    }

    const path = (req.originalUrl || req.path).split("?")[0] ?? req.path;
    if (!protectedPaths.some((re) => re.test(path))) {
      return next();
    }

    const headerToken = req.headers[CSRF_HEADER_NAME];
    const cookieToken = readCsrfCookie(req);
    const header =
      typeof headerToken === "string"
        ? headerToken
        : Array.isArray(headerToken)
          ? headerToken[0]
          : undefined;

    if (!header || !cookieToken || header !== cookieToken) {
      return res.status(403).json({ message: "Invalid CSRF token" });
    }

    return next();
  };
}
