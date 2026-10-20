import { LifeBuoy, MapPin, Phone } from "lucide-react";
import { getSiteChrome, getSiteConfig, SITE_ROUTES } from "@/config";
import { CONTACT, FOOTER } from "@/features/landing/content";
import { cn } from "@/lib/utils";

export type SiteFooterProps = {
  className?: string;
};

const DETAIL_ICONS = { phone: Phone, map: MapPin, support: LifeBuoy };

type ContactDetail = {
  label: string;
  value: string;
  href: string;
  icon: keyof typeof DETAIL_ICONS;
};

/** Brand, contact details and legal links, over a copyright bar. */
export function SiteFooter({ className }: SiteFooterProps) {
  const { name, supportEmail } = getSiteConfig();
  const { homeHref } = getSiteChrome();
  const year = new Date().getFullYear();
  const details: ContactDetail[] = [
    ...CONTACT.details,
    ...(supportEmail
      ? [
          {
            label: "Technical support",
            value: supportEmail,
            href: `mailto:${supportEmail}`,
            icon: "support" as const,
          },
        ]
      : []),
  ];

  return (
    <footer className={cn("site-footer", className)}>
      <div className="site-footer__inner">
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <a className="site-footer__logo" href={homeHref} aria-label={name}>
              <img
                src="/logo-mark.png"
                alt=""
                width={36}
                height={42}
                decoding="async"
                loading="lazy"
              />
              <span>{name}</span>
            </a>
            <p className="site-footer__blurb">{FOOTER.blurb}</p>
          </div>

          <div className="site-footer__col site-footer__col--contact">
            <h3>{FOOTER.contactTitle}</h3>
            {details.map((detail) => {
              const Icon = DETAIL_ICONS[detail.icon];
              return (
                <a
                  key={detail.label}
                  className="site-footer__detail"
                  href={detail.href}
                  {...(detail.href.startsWith("http")
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>
                    <small>{detail.label}</small>
                    {detail.value}
                  </span>
                </a>
              );
            })}
          </div>

          <nav className="site-footer__col" aria-label={FOOTER.legalTitle}>
            <h3>{FOOTER.legalTitle}</h3>
            <a href={SITE_ROUTES.TERMS}>Terms &amp; Conditions</a>
            <a href={SITE_ROUTES.PRIVACY}>Privacy Policy</a>
          </nav>
        </div>

        <div className="site-footer__bar">
          <p>
            © {year} {name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export const GlobalFooter = SiteFooter;
export type GlobalFooterProps = SiteFooterProps;
