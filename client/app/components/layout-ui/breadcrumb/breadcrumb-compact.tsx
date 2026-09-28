import { Link } from "react-router";
import { ChevronRightIcon, HomeIcon } from "lucide-react";
import type { BreadcrumbItem } from "~/config/breadcrumb.config";
import { APP_ROUTES } from "~/config";
import { useI18n } from "~/hooks";

export type BreadcrumbCompactProps = {
  items: BreadcrumbItem[];
  homeHref?: string;
  homeLabel?: string;
  className?: string;
};

export function BreadcrumbCompact({
  items,
  homeHref = APP_ROUTES.DASHBOARD,
  homeLabel,
  className,
}: BreadcrumbCompactProps) {
  const { t } = useI18n();
  if (items.length === 0) return null;

  const home = homeLabel ?? t("nav.items.dashboard");
  const trail: Array<{ label: string; href?: string }> = [
    { label: home, href: homeHref },
    ...items.map((item) => ({
      label: item.labelKey ? t(item.labelKey) : item.label,
      href: item.href,
    })),
  ];

  return (
    <nav
      className={`flex flex-wrap items-center gap-2 text-sm text-muted-foreground ${className ?? ""}`}
      aria-label={t("common.breadcrumb")}
    >
      {trail.map((item, index) => {
        const isLast = index === trail.length - 1;
        const isHome = index === 0;

        return (
          <div
            key={`${item.href ?? item.label}-${index}`}
            className="flex items-center gap-2"
          >
            {index > 0 ? (
              <ChevronRightIcon className="h-4 w-4 shrink-0 rtl:rotate-180" />
            ) : null}
            {isLast ? (
              <span className="font-medium text-foreground">{item.label}</span>
            ) : isHome && item.href ? (
              <Link
                to={item.href}
                className="transition-colors hover:text-foreground"
                aria-label={item.label}
              >
                <HomeIcon className="h-4 w-4" />
              </Link>
            ) : item.href ? (
              <Link
                to={item.href}
                className="transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ) : (
              // No page of its own — a label, not a link to a 404.
              <span>{item.label}</span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
