import type { IBillingOutstandingSummary } from "@payback-billing/contracts";
import { Download, Upload } from "lucide-react";
import { useEffect } from "react";
import { DetailStat } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useMaybeOp, useOp, type OpsStore } from "~/ops";
import { billingDownloadUrls } from "../api";
import { formatMoney } from "../format";

/**
 * Outstanding totals for one recipient (`getOutstandingBillings`) plus the
 * billings actions (export, import, new). Rows are NOT rendered here — the
 * `listBillings` component is the billings list, mounted separately by the
 * page so it keeps its own filters, paging and row actions.
 */
export function OutstandingBillingsSection({
  store,
  userId,
  title,
  actions,
}: {
  store: OpsStore;
  userId?: string | null;
  /** Section heading; defaults to the billings module's own label. */
  title?: string;
  /** Extra buttons rendered before the export / import / new actions. */
  actions?: React.ReactNode;
}) {
  const { t, intlLocale } = useI18n();
  const summaryOp = useOp(store, "getOutstandingBillings");
  const createBilling = useOp(store, "createBilling");
  // Optional — packs that don't offer Excel import simply don't pick the op.
  const importBillings = useMaybeOp(store, "importBillingsExcel");

  useEffect(() => {
    if (!userId) return;
    if (summaryOp.kind === "query") summaryOp.setParams({ userId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const summary =
    summaryOp.kind === "query"
      ? (summaryOp.data as IBillingOutstandingSummary | null | undefined)
      : undefined;
  const totals = summary?.totalOutstanding ?? [];

  return (
    <section id="billing" className="scroll-mt-20 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {title ?? t("billings.outstanding.title")}
        </h2>
        <div className="flex items-center gap-2">
          {actions}
          {/* Export is a plain download URL, not an op — gate it on the
              same summary read the totals above already require. */}
          {userId && summaryOp.allowed ? (
            <Button type="button" size="sm" variant="outline" asChild>
              <a href={billingDownloadUrls.receivableAging(userId)}>
                <Download className="size-3.5" />
                {t("billings.actions.exportReceivableAging")}
              </a>
            </Button>
          ) : null}
          {importBillings?.kind === "mutation" && importBillings.allowed ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => importBillings.open()}
            >
              <Upload className="size-3.5" />
              {t("billings.actions.import")}
            </Button>
          ) : null}
          {userId &&
          createBilling.kind === "mutation" &&
          createBilling.allowed ? (
            <Button
              type="button"
              size="sm"
              onClick={() => createBilling.open({ recipientUserId: userId })}
            >
              {t("billings.new")}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <DetailStat
          label={t("billings.outstanding.balance")}
          value={
            totals.length
              ? totals
                  .map((item) =>
                    formatMoney(
                      item.totalAmount,
                      item.billingCurrency,
                      intlLocale,
                    ),
                  )
                  .join(" · ")
              : 0
          }
          hint={summary?.totalOutstandingCount ?? undefined}
        />
      </div>
    </section>
  );
}
