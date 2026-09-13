import { DetailField } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";
import type { BusinessDetailRow } from "../types";

/** Feature overrides on top of the plan — shown as chips in the sidebar. */
export function FeaturesSection({ business }: { business: BusinessDetailRow }) {
  const { t } = useI18n();

  const chips = (
    items: readonly string[] | null | undefined,
    variant: "secondary" | "destructive",
  ) =>
    items?.length ? (
      <div className="flex flex-wrap gap-1.5">
        {items.map((feature) => (
          <Badge key={feature} variant={variant} className="capitalize">
            {String(feature).replaceAll("_", " ").toLowerCase()}
          </Badge>
        ))}
      </div>
    ) : null;

  return (
    <section id="features" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.features")}
      </h2>
      <div className="grid gap-3 rounded-xl border border-border/70 bg-background p-4">
        <DetailField
          label={t("businesses.fields.includeFeatures")}
          value={chips(business.includeFeatures, "secondary")}
          empty={t("common.status.none")}
        />
        <DetailField
          label={t("businesses.fields.excludeFeatures")}
          value={chips(business.excludeFeatures, "destructive")}
          empty={t("common.status.none")}
        />
      </div>
    </section>
  );
}
