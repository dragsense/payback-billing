import { useEffect, useRef } from "react";
import type { IOutstandingPurchase } from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { OUTSTANDING_PURCHASES_OP } from "~/features/purchases/ops/bundles";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/** Amount typed against each invoice, by invoice id. Blank is "nothing". */
export type AllocationDrafts = Record<string, string>;

export const toAllocationsPayload = (drafts: AllocationDrafts) =>
  Object.entries(drafts)
    .filter(([, amount]) => Number(amount) > 0)
    .map(([purchaseId, amount]) => ({ purchaseId, amount: Number(amount) }));

export const allocatedTotal = (drafts: AllocationDrafts) =>
  Object.values(drafts).reduce((sum, amount) => sum + (Number(amount) || 0), 0);

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * The supplier's unpaid invoices, each with a box for how much of this payment
 * goes against it. Whatever is left unallocated stays on the payment as an
 * advance. Read from the purchases bundle the page listed; it refetches for
 * whichever supplier is chosen.
 */
export function PaymentAllocationsInput({
  store,
  supplierId,
  currency,
  available,
  drafts,
  onChange,
  onSupplierChange,
}: {
  store: OpsStore;
  supplierId: string;
  /** The payment's currency — it settles invoices in the same one. */
  currency: string;
  /** What there is to allocate: the amount paid plus the tax withheld. */
  available: number;
  drafts: AllocationDrafts;
  onChange: (drafts: AllocationDrafts) => void;
  /** Another supplier or currency was chosen: those invoices are not this payment's. */
  onSupplierChange: () => void;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const op = useMaybeOp(store, OUTSTANDING_PURCHASES_OP);
  const scope = `${supplierId}:${currency}`;
  const previous = useRef(scope);

  useEffect(() => {
    if (op?.kind === "query") op.setParams({ supplierId, currency });
    if (previous.current !== scope && !previous.current.startsWith(":")) {
      onSupplierChange();
    }
    previous.current = scope;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  if (op?.kind !== "query" || !op.allowed) return null;

  const invoices = supplierId
    ? ((op.data as IOutstandingPurchase[] | undefined) ?? [])
    : [];
  const allocated = round2(allocatedTotal(drafts));
  const advance = round2(available - allocated);
  const amount = (value: number) => <Money value={value} currency={currency} />;

  /** Oldest first, each in full, until the money runs out. */
  const autoAllocate = () => {
    let remaining = round2(available);
    const next: AllocationDrafts = {};
    for (const invoice of invoices) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, invoice.outstandingAmount);
      next[invoice.id] = String(round2(take));
      remaining = round2(remaining - take);
    }
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {invoices.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
          {!supplierId
            ? t("supplierPayments.allocations.chooseSupplier")
            : op.isPending
              ? t("common.status.loading")
              : t("supplierPayments.allocations.none")}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {t("supplierPayments.allocations.hint")}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={available <= 0}
                onClick={autoAllocate}
              >
                {t("supplierPayments.allocations.auto")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange({})}
              >
                {t("common.actions.clear")}
              </Button>
            </div>
          </div>
          {/* A client with many unpaid invoices: the list scrolls, the totals stay in view. */}
          <div className="max-h-80 divide-y divide-border/70 overflow-y-auto rounded-xl border border-border/70">
            {invoices.map((invoice) => {
              const typed = Number(drafts[invoice.id] || 0);
              const tooMuch = typed > invoice.outstandingAmount;
              return (
                <div
                  key={invoice.id}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {invoice.documentNo}
                      {invoice.supplierInvoiceNo
                        ? ` · ${invoice.supplierInvoiceNo}`
                        : ""}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {invoice.dueDate
                        ? `${t("supplierPayments.allocations.due")} ${formatDate(invoice.dueDate)} · `
                        : ""}
                      {t("supplierPayments.allocations.outstanding")}{" "}
                      {amount(invoice.outstandingAmount)}
                    </p>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-32 text-right tabular-nums"
                    aria-label={t("supplierPayments.allocations.amount")}
                    aria-invalid={tooMuch}
                    placeholder="0.00"
                    value={drafts[invoice.id] ?? ""}
                    onChange={(e) =>
                      onChange({ ...drafts, [invoice.id]: e.target.value })
                    }
                  />
                </div>
              );
            })}
          </div>
        </>
      )}

      <dl className="ml-auto grid max-w-xs gap-1 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">
            {t("supplierPayments.allocations.available")}
          </dt>
          <dd className="tabular-nums">{amount(available)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">
            {t("supplierPayments.allocations.allocated")}
          </dt>
          <dd className="tabular-nums">{amount(allocated)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-t pt-1 font-semibold">
          <dt>{t("supplierPayments.allocations.advance")}</dt>
          <dd
            className={
              advance < 0 ? "text-destructive tabular-nums" : "tabular-nums"
            }
          >
            {amount(advance)}
          </dd>
        </div>
      </dl>
      {advance < 0 ? (
        <p className="text-right text-xs text-destructive">
          {t("supplierPayments.allocations.overAllocated")}
        </p>
      ) : null}
    </div>
  );
}
