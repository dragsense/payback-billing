import { useEffect, useState } from "react";
import type { IOutstandingPurchase } from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Modal } from "~/components/layout-ui/modal";
import { OUTSTANDING_PURCHASES_OP } from "~/features/purchases/ops/bundles";
import { useI18n } from "~/hooks";
import { useMaybeOp, type MutationOpComponentProps } from "~/ops";
import { isPurchaseReturn } from "./purchase-return-form-modal";

/**
 * Sets the credit a posted return is holding against one of the supplier's
 * unpaid invoices in the same currency — opened with the return. The server
 * takes as much of the credit as the invoice still owes.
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
  const row = isPurchaseReturn(payload) ? payload : null;
  const invoicesOp = useMaybeOp(store, OUTSTANDING_PURCHASES_OP);
  const [purchaseId, setPurchaseId] = useState("");

  useEffect(() => {
    if (!isOpen || !row) return;
    setPurchaseId("");
    if (invoicesOp?.kind === "query") {
      invoicesOp.setParams({ supplierId: row.supplierId, currency: row.currency });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  if (!isOpen || !row) return null;

  const invoices =
    invoicesOp?.kind === "query" && invoicesOp.allowed
      ? ((invoicesOp.data as IOutstandingPurchase[] | undefined) ?? [])
      : [];
  const chosen = invoices.find((invoice) => invoice.id === purchaseId);

  return (
    <Modal
      open={isOpen}
      title={t("purchaseReturns.applyCredit.title", { number: row.documentNo })}
      description={t("purchaseReturns.applyCredit.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchaseReturns.applyCredit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={isPending || !purchaseId}
            onClick={() =>
              void submit({ id: row.id, purchaseId })
                .then(() => close())
                .catch(() => {})
            }
          >
            {isPending
              ? t("purchaseReturns.applyCredit.submitting")
              : t("purchaseReturns.applyCredit.submit")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2 text-sm">
          <span className="text-muted-foreground">
            {t("purchaseReturns.view.unapplied")}
          </span>
          <span className="font-semibold tabular-nums">
            <Money value={row.unappliedAmount} currency={row.currency} />
          </span>
        </p>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            {t("purchaseReturns.fields.purchase")}
          </Label>
          <Combobox
            options={invoices.map((invoice) => ({
              value: invoice.id,
              label: invoice.supplierInvoiceNo
                ? `${invoice.documentNo} · ${invoice.supplierInvoiceNo}`
                : invoice.documentNo,
            }))}
            value={purchaseId}
            onChange={setPurchaseId}
            placeholder={t("purchaseReturns.applyCredit.choose")}
          />
          {chosen ? (
            <p className="text-xs text-muted-foreground">
              {t("purchaseReturns.applyCredit.owes")}{" "}
              <Money value={chosen.outstandingAmount} currency={chosen.currency} />
            </p>
          ) : invoices.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("purchaseReturns.applyCredit.none", { currency: row.currency })}
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
