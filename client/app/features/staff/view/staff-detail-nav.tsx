import { HandCoins, Wallet } from "lucide-react";
import type { TranslationKey } from "~/locales";
import { cn } from "~/lib/utils";
import { useI18n } from "~/hooks";

/**
 * A staff member's sections, as tabs in the sidebar — the same shape as the
 * business and client pages.
 *
 * The two tabs are the two directions money moves: what they collected for
 * the business, and what the business paid them.
 *
 * The person is not a tab: they sit above whichever tab is open, and their own
 * things live on the user page.
 */
export const STAFF_TABS = [
  {
    id: "salary",
    labelKey: "staff.pay.section" as TranslationKey,
    icon: Wallet,
  },
  {
    id: "collections",
    labelKey: "staff.detail.collected" as TranslationKey,
    icon: HandCoins,
  },
] as const;

export type StaffTab = (typeof STAFF_TABS)[number]["id"];

export function StaffDetailNav({
  value,
  onChange,
  hidden = [],
}: {
  value: StaffTab;
  onChange: (next: StaffTab) => void;
  /** Tabs this viewer may not see — pay, without `staff:view_pay`. */
  hidden?: StaffTab[];
}) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t("staff.detail.title")}
      className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible"
    >
      {STAFF_TABS.filter((tab) => !hidden.includes(tab.id)).map((tab) => {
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
