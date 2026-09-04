import { getSiteConfig } from "./site.config";
import { SITE_ROUTES } from "./routes.config";
import { NAV_ITEMS } from "../features/landing/content";

export type SiteNavItem = {
  label: string;
  href: string;
};

export type SiteChrome = {
  brand: string;
  homeHref: string;
  apiUrl: string;
  coverImage: string;
  tagline: string;
  description: string;
  navItems: SiteNavItem[];
};

export function getSiteChrome(site = getSiteConfig()): SiteChrome {
  return {
    brand: site.name,
    homeHref: SITE_ROUTES.HOME,
    apiUrl: site.apiUrl,
    coverImage: site.coverImage,
    tagline: site.tagline,
    description: site.description,
    navItems: NAV_ITEMS.map((item) => ({
      label: item.label,
      href: item.href,
    })),
  };
}
