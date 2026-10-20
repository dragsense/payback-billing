import type { IBillingOutstandingSummary } from "@payback-billing/contracts";
import { useEffect } from "react";
import { DetailStat } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";
import { formatMoney } from "../format";
import { ReceivableAgingButton } from "./receivable-aging-button";

/**
 * What one company still owes, per currency (`getOutstandingBillings`), and
 * its receivable-aging download. Renders nothing for a pack without the op.
 */
export function OutstandingBalance({
  store,
  companyId,
}: {
  store: OpsStore;
  companyId: string;
}) {
  const { t, intlLocale } = useI18n();
  const summaryOp = useMaybeOp(store, "getOutstandingBillings");

  useEffect(() => {
    if (summaryOp?.kind === "query") summaryOp.setParams({ companyId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  if (summaryOp?.kind !== "query" || !summaryOp.allowed) return null;
  const summary = summaryOp.data as IBillingOutstandingSummary | null | undefined;
  const totals = summary?.totalOutstanding ?? [];

  return (
    <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
      <DetailStat
        label={t("billings.outstanding.balance")}
        value={
          totals.length
            ? totals
                .map((item) =>
                  formatMoney(item.totalAmount, item.billingCurrency, intlLocale),
                )
                .join(" · ")
            : t("billings.outstanding.empty")
        }
        hint={
          summary?.totalOutstandingCount
            ? t("billings.outstanding.unpaidCount", {
                count: summary.totalOutstandingCount,
              })
            : undefined
        }
      />
      <ReceivableAgingButton companyId={companyId} className="sm:w-auto" />
    </div>
  );
}
