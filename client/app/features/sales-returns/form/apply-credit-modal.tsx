import { useEffect, useState } from "react";
import type { IBilling, IOutstandingBilling } from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { OUTSTANDING_BILLINGS_OP } from "~/features/sales-documents/ops/bundles";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useMaybeOp, type MutationOpComponentProps } from "~/ops";

/** What of a credit note is still the client's to use. */
export const creditLeft = (note: IBilling): number =>
  Math.max(
    0,
    Math.round(
      (note.amount -
        (Number(note.paidAmount) || 0) -
        (note.creditAppliedAmount ?? 0)) *
        100,
    ) / 100,
  );

/**
 * Sets a credit note's credit against one of the client's unpaid invoices —
 * opened with the credit note. The invoice takes as much as it still owes.
 */
export function ApplyCreditModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const note = (payload ?? null) as IBilling | null;
  const op = useMaybeOp(store, OUTSTANDING_BILLINGS_OP);
  const [billingId, setBillingId] = useState("");

  useEffect(() => {
    if (!isOpen || !note?.companyId) return;
    if (op?.kind === "query") {
      op.setParams({
        companyId: note.companyId,
        currency: note.billingCurrency,
      });
    }
    // The invoice the goods came back from is the obvious one to credit.
    setBillingId(note.sourceBillingId ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, note?.id]);

  if (!isOpen || !note) return null;

  const invoices =
    op?.kind === "query"
      ? ((op.data as IOutstandingBilling[] | undefined) ?? [])
      : [];
  const chosen = invoices.find((invoice) => invoice.id === billingId);
  const currency = note.billingCurrency;
  const left = creditLeft(note);

  return (
    <Modal
      open={isOpen}
      title={t("salesReturns.apply.title", {
        number: note.invoiceRef ?? note.title,
      })}
      description={t("salesReturns.apply.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("salesReturns.apply.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={isPending || !chosen}
            onClick={() =>
              void submit({ id: note.id, billingId })
                .then(close)
                .catch(() => {})
            }
          >
            {isPending
              ? t("salesReturns.apply.submitting")
              : t("salesReturns.apply.submit")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t("salesReturns.apply.available")}{" "}
          <span className="font-semibold text-foreground tabular-nums">
            <Money value={left} currency={currency} />
          </span>
        </p>
        {invoices.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
            {op?.kind === "query" && op.isPending
              ? t("common.status.loading")
              : t("salesReturns.apply.none")}
          </p>
        ) : (
          <div
            role="radiogroup"
            className="max-h-80 divide-y divide-border/70 overflow-y-auto rounded-xl border border-border/70"
          >
            {invoices.map((invoice) => (
              <button
                key={invoice.id}
                type="button"
                role="radio"
                aria-checked={invoice.id === billingId}
                onClick={() => setBillingId(invoice.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start outline-none ring-ring focus-visible:ring-2",
                  invoice.id === billingId && "bg-accent",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {invoice.invoiceRef ?? invoice.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {t("salesReturns.apply.due")} {formatDate(invoice.dueDate)}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  <Money value={invoice.outstandingAmount} currency={currency} />
                </span>
              </button>
            ))}
          </div>
        )}
        {chosen ? (
          <p className="text-xs text-muted-foreground">
            {t("salesReturns.apply.willApply")}{" "}
            <Money
              value={Math.min(left, chosen.outstandingAmount)}
              currency={currency}
            />
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
