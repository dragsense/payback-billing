import type { IBillingCollectedSummary } from "@payback-billing/contracts";
import { DetailStat } from "~/components/layout-ui";
import { formatMoney } from "~/features/billings/format";
import { useI18n } from "~/hooks";

/**
 * `GET /billings/collected/user/:userId` — `getBillingsCollected` in billings
 * `ops/core.ts`, an independent op (not bundled onto the staff
 * entity), same convention as `BillingsSection` below it.
 */
export function CollectedSection({
  summary,
  isPending,
}: {
  summary: IBillingCollectedSummary | null | undefined;
  isPending: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const totals = summary?.collectedByCurrency ?? [];

  return (
    <section id="collected" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("staff.detail.collected")}
      </h2>
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.collected.loading")}
        </p>
      ) : totals.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.collected.empty")}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {totals.map((row) => (
            <DetailStat
              key={row.currency}
              label={row.currency}
              value={formatMoney(row.totalCollected, row.currency, intlLocale)}
              hint={t("billings.collected.payments", { count: row.totalCount })}
            />
          ))}
        </div>
      )}
    </section>
  );
}
