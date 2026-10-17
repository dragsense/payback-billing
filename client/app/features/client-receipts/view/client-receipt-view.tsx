import { EPaymentMethod, type IClientReceipt } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { clientName } from "~/features/sales-documents/hooks/use-client-options";
import { useDateFormat } from "~/features/settings";
import { PrintEmailButtons } from "~/features/sales-documents/view/print-email-buttons";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isClientReceipt } from "../form/client-receipt-form-modal";
import { ClientReceiptStatusBadge } from "./client-receipt-status-badge";

/** One receipt, read-only: how it was paid and which invoices it settled. */
export function ClientReceiptView({
  data,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  if (!isOpen) return null;

  // The row the list opened it with, until the full receipt arrives.
  const opened = isClientReceipt(payload) ? payload : null;
  const loaded = isClientReceipt(data) ? data : null;
  const doc: IClientReceipt | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const allocations = loaded?.id === doc.id ? (loaded.allocations ?? []) : null;
  const refunds = loaded?.id === doc.id ? (loaded.refunds ?? []) : [];
  const amount = (value: number) => <Money value={value} currency={doc.currency} />;

  return (
    <Modal
      open={isOpen}
      title={t("clientReceipts.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clientReceipts.loadFailed")
          : null
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <PrintEmailButtons
            store={store}
            apiPath="/client-receipts"
            id={doc.id}
            emailOp="sendClientReceiptEmail"
          />
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.close")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <DetailField
            label={t("clientReceipts.fields.client")}
            value={doc.company ? clientName(doc.company) : undefined}
          />
          <DetailField
            label={t("clientReceipts.fields.receiptDate")}
            value={formatDate(doc.receiptDate)}
          />
          <DetailField
            label={t("clientReceipts.fields.method")}
            value={t(`billings.paymentMethods.${doc.method}`)}
          />
          <DetailField
            label={t("common.fields.status")}
            value={<ClientReceiptStatusBadge status={doc.status} />}
          />
          {doc.method === EPaymentMethod.CHECK ? (
            <DetailField
              label={t("clientReceipts.fields.chequeNo")}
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
              label={t("clientReceipts.fields.reference")}
              value={doc.reference}
            />
          ) : null}
        </div>
        {doc.notes ? (
          <DetailField label={t("clientReceipts.fields.notes")} value={doc.notes} />
        ) : null}
        {loaded?.id === doc.id && loaded.documents?.length ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t("clientReceipts.fields.paymentProof")}
            </p>
            <div className="flex flex-wrap gap-2">
              {loaded.documents.map((document) => (
                <a
                  key={document.id}
                  href={document.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border px-3 py-2 text-xs underline"
                >
                  {document.originalName}
                </a>
              ))}
            </div>
          </div>
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("salesDocuments.reason")}
            value={doc.cancelReason}
          />
        ) : null}

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("clientReceipts.allocations.title")}
          </p>
          {allocations && allocations.length > 0 ? (
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {allocations.map((allocation) => (
                <div
                  key={allocation.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <p className="truncate text-sm font-medium">
                    {allocation.billing?.invoiceRef ??
                      allocation.billing?.title ??
                      allocation.billingId}
                    {allocation.billing?.invoiceRef
                      ? ` · ${allocation.billing.title}`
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
                : t("clientReceipts.allocations.noneMade")}
            </p>
          )}
        </div>

        {refunds.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t("clientReceipts.refund.listTitle")}
            </p>
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {refunds.map((refund) => (
                <div
                  key={refund.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {refund.documentNo} · {formatDate(refund.refundDate)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {refund.reason}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {amount(refund.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <dl className="ml-auto grid max-w-xs gap-1 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">
              {t("clientReceipts.fields.amount")}
            </dt>
            <dd className="tabular-nums">{amount(doc.amount)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 border-t pt-1">
            <dt className="text-muted-foreground">
              {t("clientReceipts.allocations.allocated")}
            </dt>
            <dd className="tabular-nums">{amount(doc.allocatedAmount)}</dd>
          </div>
          {doc.refundedAmount > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("clientReceipts.refund.refunded")}
              </dt>
              <dd className="tabular-nums">{amount(doc.refundedAmount)}</dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 font-semibold">
            <dt>{t("clientReceipts.allocations.advance")}</dt>
            <dd className="tabular-nums">{amount(doc.unallocatedAmount)}</dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}
