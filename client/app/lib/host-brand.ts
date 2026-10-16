/**
 * Which brand the screen shows, decided by the host first:
 *
 *  - a business host (its subdomain, or a domain it owns) never shows the
 *    app's own name or logo. Its theme and name come from the server; while
 *    the server cannot be reached, the subdomain stands in as the title and
 *    its first letter as the logo.
 *  - the platform's own host shows the platform business's theme when the
 *    server sends one, and the app's name and logo otherwise.
 */
import { resolveHost } from "@payback-billing/contracts";
import { getAppConfig } from "~/config";
import { usePortalBrand } from "~/lib/portal-brand";

/**
 * The business label of this host — `acme` on `acme.paybackbilling.com`, the
 * first label of a custom domain — or null on the platform's own host.
 */
export function hostBusinessLabel(): string | null {
  if (typeof window === "undefined") return null;
  const resolved = resolveHost(
    window.location.hostname,
    getAppConfig().platformDomain,
  );
  if (resolved.kind === "subdomain") return resolved.domain;
  if (resolved.kind === "custom") return resolved.domain.split(".")[0] ?? null;
  return null;
}

/** `acme-traders` → `Acme Traders`. */
function titleFromLabel(label: string): string {
  return label
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export type HostBrand = {
  /** False until it is known what the host shows — draw a placeholder. */
  resolved: boolean;
  /** A business host (subdomain or custom domain). */
  isBusinessHost: boolean;
  title: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  /** The letter on the tile when there is no logo. */
  initial: string;
};

export function useHostBrand(): HostBrand {
  const app = getAppConfig();
  const { resolved, brand } = usePortalBrand();
  const label = hostBusinessLabel();
  const title =
    brand?.title?.trim() || (label ? titleFromLabel(label) : app.name);

  return {
    resolved,
    isBusinessHost: Boolean(label),
    title,
    logoLightUrl:
      brand?.logoLightUrl ??
      brand?.logoDarkUrl ??
      // Only the platform's own host falls back to the app's mark.
      (label ? null : app.logoMark),
    logoDarkUrl: brand?.logoDarkUrl ?? null,
    initial: title.trim().charAt(0).toUpperCase() || "•",
  };
}
