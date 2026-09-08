import { useI18n } from "~/hooks";
import type { BusinessDetailRow } from "../types";

export function OwnerSection({ business }: { business: BusinessDetailRow }) {
  const { t } = useI18n();
  const ownerName = business.user
    ? `${business.user.firstName ?? ""} ${business.user.lastName ?? ""}`.trim()
    : null;

  return (
    <section id="owner" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.owner")}
      </h2>
      <p className="text-sm">
        {ownerName || t("common.status.dash")}
        {business.user?.email ? (
          <span className="text-muted-foreground"> · {business.user.email}</span>
        ) : null}
      </p>
    </section>
  );
}
