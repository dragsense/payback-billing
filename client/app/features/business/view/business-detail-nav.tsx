import { Building2, CreditCard, Plug, ShieldCheck } from "lucide-react";
import type { TranslationKey } from "~/locales";
import { cn } from "~/lib/utils";
import { useI18n } from "~/hooks";

/**
 * The detail page's sections, as tabs in the sidebar.
 *
 * The owner summary is not here: it sits above whichever tab is open, because
 * knowing whose business this is matters on every one of them.
 *
 * Nor are the person's own things — their profile, their API keys, their login
 * state — which live on the owner page, or the company's billings, which live on
 * the company page. Both are a click away from the panels above.
 */
export const BUSINESS_TABS = [
  {
    id: "company",
    labelKey: "businesses.detail.company" as TranslationKey,
    icon: Building2,
  },
  {
    id: "integrations",
    labelKey: "businesses.detail.integrations" as TranslationKey,
    icon: Plug,
  },
  {
    id: "admin",
    labelKey: "businesses.admin.title" as TranslationKey,
    icon: ShieldCheck,
  },
  {
    id: "subscription",
    labelKey: "businessSubscriptions.card.title" as TranslationKey,
    icon: CreditCard,
  },
] as const;

export type BusinessTab = (typeof BUSINESS_TABS)[number]["id"];

export function BusinessDetailNav({
  value,
  onChange,
}: {
  value: BusinessTab;
  onChange: (next: BusinessTab) => void;
}) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t("businesses.detail.title")}
      className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible"
    >
      {BUSINESS_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onChange(tab.id)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {t(tab.labelKey)}
          </button>
        );
      })}
    </nav>
  );
}
