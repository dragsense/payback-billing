import type { RequestHandler } from "express";
import helmet from "helmet";

export type HelmetSetupOptions = {
  isProduction: boolean;
  /** Allowed browser origins (CORS) — also used for CSP connect-src. */
  corsOrigins: string[];
};

/**
 * Helmet with CSP + standard browser hardening headers.
 * Scalar `/docs` needs inline script/style; API JSON routes still get CSP.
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

  return helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        // Scalar loads @scalar/api-reference from jsDelivr
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "'unsafe-eval'",
          "https://cdn.jsdelivr.net",
        ],
        // Printable documents (invoice, slips, reports) use inline handlers:
        // the Print button and the logo's onerror fallback.
        scriptSrcAttr: ["'unsafe-inline'"],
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
