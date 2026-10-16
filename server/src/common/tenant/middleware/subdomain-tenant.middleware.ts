import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { ConfigService } from "@nestjs/config";
import { EAppMode, resolveHost } from "@payback-billing/contracts";
import { RequestContext } from "../../context";
import type { TenantConfig } from "../../../config";

/**
 * Work out which business a request is for, from its Host.
 *
 * A business's stored `domain` is either a bare label served under the platform
 * domain, or a whole domain it owns. Three cases, decided by `resolveHost`:
 *
 *  - `paybackbilling.com`, a reserved label under it, `localhost` or an IP →
 *    the platform's own site. No subdomain; the tenant guard resolves the
 *    platform business (the one the platform owner owns).
 *  - `apex.paybackbilling.com` → the first label *is* the stored domain (`apex`).
 *  - `abc.com`, `abc.xyz.com` → not ours, so the business stored the whole host;
 *    it is matched in full.
 *
 * Only the resolved value is published. Looking the business up is left to
 * whatever needs it, so this stays synchronous and free of a database round trip
 * on every request.
 */
@Injectable()
export class SubdomainTenantMiddleware implements NestMiddleware {
  constructor(private readonly config: ConfigService) {}

  use(req: Request, _res: Response, next: NextFunction): void {
    const tenant = this.config.getOrThrow<TenantConfig>("tenant");
    if (tenant.appMode !== EAppMode.SUBDOMAIN_TENANT) {
      return next();
    }

    // `req.hostname` already excludes the port. Fall back to the header for
    // requests that arrive without Express's parsed host.
    const host = req.hostname || req.headers.host || "";
    if (!host) return next();

    const resolved = resolveHost(host, tenant.platformDomain);
    // A reserved label is the platform's own, never a business — checked here as
    // well as in `resolveHost`, since the list is configurable per deployment.
    if (
      resolved.kind === "platform" ||
      (resolved.kind === "subdomain" &&
        tenant.reservedSubdomains.includes(resolved.domain))
    ) {
      return next();
    }

    const typed = req as Request & { businessDomain?: string };
    typed.businessDomain = resolved.domain;
    RequestContext.set("subdomain", resolved.domain);
    next();
  }
}
