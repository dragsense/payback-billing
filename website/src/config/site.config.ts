import { sameOriginGatewayUrl } from "../lib/public-url";

export type SiteConfig = {
  name: string;
  tagline: string;
  description: string;
  coverImage: string;
  appUrl: string;
  apiUrl: string;
};

export function getSiteConfig(): SiteConfig {
  return {
    name: import.meta.env.PUBLIC_SITE_NAME ?? "Payback Billing",
    tagline:
      import.meta.env.PUBLIC_SITE_TAGLINE ??
      "Pakistan's Billing Management Platform",
    description:
      import.meta.env.PUBLIC_SITE_DESCRIPTION ??
      "The complete billing infrastructure for Pakistani businesses — multi-currency invoicing, seamless payment tracking, and fully automated FBR-compliant invoicing with NTN & SRO support.",
    coverImage: import.meta.env.PUBLIC_SITE_COVER ?? "/images/hero-cover.webp",
    appUrl: sameOriginGatewayUrl(import.meta.env.PUBLIC_APP_URL, "/app"),
    apiUrl: sameOriginGatewayUrl(import.meta.env.PUBLIC_API_URL, "/server/api"),
  };
}

export function appHref(path: string, site = getSiteConfig()): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${site.appUrl}${suffix}`;
}
