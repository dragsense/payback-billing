import type { RequestHandler, Response } from "express";
import helmet from "helmet";

export type HelmetSetupOptions = {
  isProduction: boolean;
  /** Allowed browser origins (CORS) — also used for CSP connect-src. */
  corsOrigins: string[];
};

/**
 * Pages that need inline script: the Scalar API references (`/api/docs`, and
 * the signed-in `/api/api-reference`) and the SPA when Nest serves it
 * (`/app`). Everything else — JSON, files — gets a CSP with no inline script.
 */
const INLINE_SCRIPT_PATHS =
  /^\/(?:api\/docs|api\/docs-json|api\/swagger-docs|api\/api-reference|app)(?:\/|$)/;

/**
 * Helmet with CSP + standard browser hardening headers. Two policies: a
 * strict one by default, and one allowing inline script for the paths above.
 */
export function createHelmetMiddleware(
  options: HelmetSetupOptions,
): RequestHandler {
  const connectSrc = ["'self'", ...options.corsOrigins];
  // Uploaded images (business logos) are served from the app's origins and
  // their business subdomains; in dev, from any localhost port.
  const imgOrigins = options.corsOrigins.flatMap((origin) => {
    const match = /^(https?:\/\/)(.+)$/.exec(origin);
    return match ? [origin, `${match[1]}*.${match[2]}`] : [origin];
  });
  if (!options.isProduction) {
    imgOrigins.push("http://localhost:*", "http://*.localhost:*");
  }

  const build = (scriptSrc: string[], scriptSrcAttr: string[]) =>
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc,
          scriptSrcAttr,
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            "https://fonts.googleapis.com",
            "https://cdn.jsdelivr.net",
          ],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          imgSrc: ["'self'", "data:", "blob:", ...imgOrigins, "https://cdn.jsdelivr.net"],
          connectSrc: [...connectSrc, "https://cdn.jsdelivr.net"],
          frameSrc: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: options.isProduction ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      referrerPolicy: { policy: "no-referrer" },
      hsts: options.isProduction
        ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
        : false,
      hidePoweredBy: true,
      frameguard: { action: "deny" },
      noSniff: true,
      xssFilter: true,
    });

  const strict = build(["'self'"], ["'none'"]);
  // Scalar loads @scalar/api-reference from jsDelivr and runs inline.
  const inline = build(
    ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.jsdelivr.net"],
    ["'unsafe-inline'"],
  );

  return (req, res, next) =>
    (INLINE_SCRIPT_PATHS.test(req.path) ? inline : strict)(req, res, next);
}

/**
 * Send a printable HTML page (invoice, receipt, slip, report). They carry
 * a small inline script (zoom / Print button) and `onclick` / `onerror`
 * handlers, so they get their own CSP: inline script allowed, but nothing
 * loaded from elsewhere except images (the business logo). Everything
 * printed on them is escaped server-side.
 */
export function sendPrintHtml(res: Response, html: string): void {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'none'",
      "script-src 'unsafe-inline'",
      "script-src-attr 'unsafe-inline'",
      "style-src 'unsafe-inline' https://fonts.googleapis.com",
      "font-src https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https: http:",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
  );
  res.type("html").send(html);
}

/** Extra headers Helmet does not set by default. */
export const permissionsPolicyMiddleware: RequestHandler = (
  _req,
  res,
  next,
) => {
  res.setHeader(
    "Permissions-Policy",
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
  );
  next();
};
