import { getSiteConfig, SITE_ROUTES } from "@/config";
import { cn } from "@/lib/utils";

export type SiteFooterProps = {
  className?: string;
};

/** One slim row: copyright on the left, legal links on the right. */
export function SiteFooter({ className }: SiteFooterProps) {
  const { name } = getSiteConfig();
  const year = new Date().getFullYear();

  return (
    <footer className={cn("site-footer", className)}>
      <div className="site-footer__inner">
        <p>
          © {year} {name}. All rights reserved.
        </p>
        <nav className="site-footer__links" aria-label="Legal">
          <a href={SITE_ROUTES.TERMS}>Terms &amp; Conditions</a>
          <a href={SITE_ROUTES.PRIVACY}>Privacy Policy</a>
        </nav>
      </div>
    </footer>
  );
}

export const GlobalFooter = SiteFooter;
export type GlobalFooterProps = SiteFooterProps;
