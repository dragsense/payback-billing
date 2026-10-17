import { useEffect } from "react";
import { Split } from "lucide-react";
import type { IClientReceipt } from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/**
 * "This client already has money with you": the posted receipts still holding
 * an advance, each with Apply to set it against invoices through the allocate
 * modal. Renders nothing when there is no advance, or the store did not pick
 * `clientAdvanceOps()`.
 */
export function ClientAdvancesNotice({
  store,
  companyId,
  currency,
  onApply,
}: {
  store: OpsStore;
  companyId: string;
  /** Only advances in this currency; every currency when left out. */
  currency?: string;
  /** Runs before the allocate modal opens — a host form closes itself here. */
  onApply?: () => void;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const advancesOp = useMaybeOp(store, "listClientAdvances");
  const allocateOp = useMaybeOp(store, "allocateClientReceipt");

  useEffect(() => {
    if (advancesOp?.kind === "query") {
      advancesOp.setParams({ companyId, currency: currency ?? "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, currency]);

  if (advancesOp?.kind !== "query" || !advancesOp.allowed || !companyId) {
    return null;
  }
  const receipts = Array.isArray(advancesOp.data)
    ? (advancesOp.data as IClientReceipt[])
    : [];
  if (receipts.length === 0) return null;

  const totals = receipts.reduce<Record<string, number>>((sum, receipt) => {
    sum[receipt.currency] =
      Math.round(
        ((sum[receipt.currency] ?? 0) + Number(receipt.unallocatedAmount)) *
          100,
      ) / 100;
    return sum;
  }, {});
  const canApply = allocateOp?.kind === "mutation" && allocateOp.allowed;

  return (
    <div className="space-y-2 rounded-lg border border-amber-300/70 bg-amber-50 p-3 text-sm dark:border-amber-500/40 dark:bg-amber-950/30 sm:col-span-2">
      <p className="font-medium">
        {t("clientReceipts.advances.title")}{" "}
        {Object.entries(totals).map(([code, value], index) => (
          <span key={code} className="tabular-nums">
            {index > 0 ? " · " : ""}
            <Money value={value} currency={code} />
          </span>
        ))}
      </p>
      <p className="text-xs text-muted-foreground">
        {t("clientReceipts.advances.hint")}
      </p>
      <ul className="divide-y divide-border/70 rounded-md border border-border/70 bg-background">
        {receipts.map((receipt) => (
          <li
            key={receipt.id}
            className="flex items-center justify-between gap-3 px-3 py-2"
          >
            <span className="min-w-0 truncate">
              {receipt.documentNo} · {formatDate(receipt.receiptDate)}
            </span>
            <span className="flex items-center gap-2">
              <span className="tabular-nums">
                <Money
                  value={Number(receipt.unallocatedAmount)}
                  currency={receipt.currency}
                />
              </span>
              {canApply ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onApply?.();
                    allocateOp.open(receipt);
                  }}
                >
                  <Split className="size-3.5" />
                  {t("clientReceipts.advances.apply")}
                </Button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
