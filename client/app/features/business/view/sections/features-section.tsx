import { useI18n } from "~/hooks";
import type { BusinessDetailRow } from "../types";

export function FeaturesSection({ business }: { business: BusinessDetailRow }) {
  const { t } = useI18n();

  return (
    <section id="features" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.features")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t("businesses.fields.includeFeatures")}:{" "}
        {(business.includeFeatures ?? []).join(", ") || t("common.status.none")}
        <br />
        {t("businesses.fields.excludeFeatures")}:{" "}
        {(business.excludeFeatures ?? []).join(", ") || t("common.status.none")}
      </p>
    </section>
  );
}
