import { Building2, CreditCard } from "lucide-react";
import type { TranslationKey } from "~/locales";
import { cn } from "~/lib/utils";
import { useI18n } from "~/hooks";

/**
 * A client's sections, as tabs in the sidebar — the same shape as the business
 * page, minus the parts a client does not have: no integrations, no portal
 * customization.
 *
 * The person is not a tab: they sit above whichever tab is open, and their own
 * things live on the owner page.
 */
export const CLIENT_TABS = [
  {
    id: "company",
    labelKey: "clients.detail.company" as TranslationKey,
    icon: Building2,
  },
  {
    id: "subscription",
    labelKey: "clients.detail.subscriptions" as TranslationKey,
    icon: CreditCard,
  },
] as const;

export type ClientTab = (typeof CLIENT_TABS)[number]["id"];

export function ClientDetailNav({
  value,
  onChange,
  hidden = [],
}: {
  value: ClientTab;
  onChange: (next: ClientTab) => void;
  /** Tabs the business plan does not include. */
  hidden?: ClientTab[];
}) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t("clients.detail.title")}
      className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible"
    >
      {CLIENT_TABS.filter((tab) => !hidden.includes(tab.id)).map((tab) => {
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
