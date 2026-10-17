import { sameOriginGatewayUrl } from "../lib/public-url";

export type SiteConfig = {
  name: string;
  tagline: string;
  description: string;
  coverImage: string;
  /** Technical support address (`PUBLIC_SUPPORT_EMAIL`); empty hides it. */
  supportEmail: string;
  appUrl: string;
  apiUrl: string;
};

export function getSiteConfig(): SiteConfig {
  return {
    name: import.meta.env.PUBLIC_SITE_NAME ?? "Payback Billing",
    tagline:
      import.meta.env.PUBLIC_SITE_TAGLINE ??
      "Billing, subscriptions & digital invoicing platform",
    description:
      import.meta.env.PUBLIC_SITE_DESCRIPTION ??
      "Billing and invoicing software with tax authority integrations, digital invoices, client subscriptions, recurring billing, inventory management, a branded client portal and billing API keys.",
    coverImage: import.meta.env.PUBLIC_SITE_COVER ?? "/images/hero-cover.webp",
    supportEmail: (import.meta.env.PUBLIC_SUPPORT_EMAIL ?? "").trim(),
    appUrl: sameOriginGatewayUrl(import.meta.env.PUBLIC_APP_URL, "/app"),
    apiUrl: sameOriginGatewayUrl(import.meta.env.PUBLIC_API_URL, "/server/api"),
  };
}

export function appHref(path: string, site = getSiteConfig()): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${site.appUrl}${suffix}`;
}
