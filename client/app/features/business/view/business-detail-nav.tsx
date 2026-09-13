import { cn } from "~/lib/utils";
import { useI18n } from "~/hooks";

// Owner, company and features live in the sidebar, so they have no nav entry.
const SECTIONS = [
  { id: "integrations", labelKey: "businesses.detail.integrations" },
  { id: "subscription", labelKey: "businessSubscriptions.card.title" },
  { id: "billing", labelKey: "businesses.detail.billing" },
  { id: "apiKeys", labelKey: "businesses.detail.apiKeys" },
] as const;

export function BusinessDetailNav() {
  const { t } = useI18n();

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <nav className="sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto border-b border-border/70 bg-background/95 px-1 py-2 backdrop-blur">
      {SECTIONS.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => scrollToSection(section.id)}
          className={cn(
            "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground",
            "hover:bg-muted hover:text-foreground",
          )}
        >
          {t(section.labelKey)}
        </button>
      ))}
    </nav>
  );
}
