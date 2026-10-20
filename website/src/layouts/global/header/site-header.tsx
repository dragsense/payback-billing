import { useEffect, useState, type ReactNode } from "react";
import { getSiteChrome } from "@/config";
import { cn } from "@/lib/utils";

export type SiteHeaderProps = {
  className?: string;
  children?: ReactNode;
};

export function SiteHeader({ className, children }: SiteHeaderProps) {
  const { brand, homeHref, navItems } = getSiteChrome();
  // Fully transparent at the top of the page; a frosted bar as soon as it scrolls.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("site-header", scrolled && "is-scrolled", className)}>
      <a className="site-header__brand" href={homeHref} aria-label={brand}>
        <img
          className="site-header__logo"
          src="/logo-mark.png"
          alt=""
          width={36}
          height={42}
          decoding="async"
        />
        <span className="site-header__name">{brand}</span>
      </a>
      <nav className="site-header__nav" aria-label="Page sections">
        {navItems.map((item) => (
          <a key={item.href} href={item.href} className="site-header__link">
            {item.label}
          </a>
        ))}
      </nav>
      <div className="site-header__end">{children}</div>
    </header>
  );
}

export const GlobalHeader = SiteHeader;
export type GlobalHeaderProps = SiteHeaderProps;
