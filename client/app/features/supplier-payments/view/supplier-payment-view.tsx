import {
  ESupplierPaymentMethod,
  type ISupplierPayment,
} from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isSupplierPayment } from "../form/supplier-payment-form-modal";
import { SupplierPaymentStatusBadge } from "./supplier-payment-status-badge";

/** One payment, read-only: how it was paid and which invoices it settled. */
export function SupplierPaymentView({
  data,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  if (!isOpen) return null;

  // The row the list opened it with, until the full payment arrives.
  const opened = isSupplierPayment(payload) ? payload : null;
  const loaded = isSupplierPayment(data) ? data : null;
  const doc: ISupplierPayment | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const allocations = loaded?.id === doc.id ? (loaded.allocations ?? []) : null;
  const amount = (value: number) => <Money value={value} currency={doc.currency} />;

  return (
    <Modal
      open={isOpen}
      title={t("supplierPayments.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("supplierPayments.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <DetailField
            label={t("supplierPayments.fields.supplier")}
            value={doc.supplier?.name}
          />
          <DetailField
            label={t("supplierPayments.fields.paymentDate")}
            value={formatDate(doc.paymentDate)}
          />
          <DetailField
            label={t("supplierPayments.fields.method")}
            value={t(`supplierPayments.methods.${doc.method}`)}
          />
          <DetailField
            label={t("supplierPayments.fields.status")}
            value={<SupplierPaymentStatusBadge status={doc.status} />}
          />
          {doc.method === ESupplierPaymentMethod.CHEQUE ||
          doc.method === ESupplierPaymentMethod.CHECK ? (
            <DetailField
              label={t("supplierPayments.fields.chequeNo")}
              value={[
                doc.chequeNo,
                doc.chequeDate ? formatDate(doc.chequeDate) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ) : null}
          {doc.reference ? (
            <DetailField
              label={t("supplierPayments.fields.reference")}
              value={doc.reference}
            />
          ) : null}
        </div>
        {doc.notes ? (
          <DetailField
            label={t("supplierPayments.fields.notes")}
            value={doc.notes}
          />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("supplierPayments.cancel.reason")}
            value={doc.cancelReason}
          />
        ) : null}

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("supplierPayments.allocations.title")}
          </p>
          {allocations && allocations.length > 0 ? (
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {allocations.map((allocation) => (
                <div
                  key={allocation.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <p className="truncate text-sm font-medium">
                    {allocation.purchase?.documentNo ?? allocation.purchaseId}
                    {allocation.purchase?.supplierInvoiceNo
                      ? ` · ${allocation.purchase.supplierInvoiceNo}`
                      : ""}
                  </p>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {amount(allocation.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {allocations === null && isPending
                ? t("common.status.loading")
                : t("supplierPayments.allocations.noneMade")}
            </p>
          )}
        </div>

        <dl className="ml-auto grid max-w-xs gap-1 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">
              {t("supplierPayments.fields.amount")}
            </dt>
            <dd className="tabular-nums">{amount(doc.amount)}</dd>
          </div>
          {doc.withholdingTaxAmount > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("supplierPayments.fields.withholdingTaxAmount")}
                {doc.withholdingTaxRate > 0 ? ` (${doc.withholdingTaxRate}%)` : ""}
              </dt>
              <dd className="tabular-nums">{amount(doc.withholdingTaxAmount)}</dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 border-t pt-1">
            <dt className="text-muted-foreground">
              {t("supplierPayments.allocations.allocated")}
            </dt>
            <dd className="tabular-nums">{amount(doc.allocatedAmount)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 font-semibold">
            <dt>{t("supplierPayments.allocations.advance")}</dt>
            <dd className="tabular-nums">{amount(doc.unallocatedAmount)}</dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}
