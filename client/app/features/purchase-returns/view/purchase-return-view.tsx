import {
  EPurchaseReturnStatus,
  type IPurchaseReturn,
} from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isPurchaseReturn } from "../form/purchase-return-form-modal";
import { PurchaseReturnStatusBadge } from "./purchase-return-status-badge";

/** One return, read-only: its header, where the credit went and its lines. */
export function PurchaseReturnView({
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

  // The row the list opened it with, until the full return arrives.
  const opened = isPurchaseReturn(payload) ? payload : null;
  const loaded = isPurchaseReturn(data) ? data : null;
  const doc: IPurchaseReturn | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;
  const isPosted = doc.status === EPurchaseReturnStatus.POSTED;

  return (
    <Modal
      open={isOpen}
      title={t("purchaseReturns.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchaseReturns.loadFailed")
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
            label={t("purchaseReturns.fields.supplier")}
            value={doc.supplier?.name}
          />
          <DetailField
            label={t("purchaseReturns.fields.returnDate")}
            value={formatDate(doc.returnDate)}
          />
          <DetailField
            label={t("purchaseReturns.fields.warehouse")}
            value={doc.warehouse?.name}
          />
          <DetailField
            label={t("purchaseReturns.fields.status")}
            value={<PurchaseReturnStatusBadge status={doc.status} />}
          />
          <DetailField
            label={t("purchaseReturns.fields.purchase")}
            value={doc.purchase?.documentNo}
          />
          <DetailField
            label={t("purchaseReturns.view.subtotal")}
            value={<Money value={doc.subtotal} currency={doc.currency} />}
          />
          <DetailField
            label={t("purchaseReturns.view.tax")}
            value={<Money value={doc.taxAmount} currency={doc.currency} />}
          />
          <DetailField
            label={t("purchaseReturns.fields.total")}
            value={<Money value={doc.totalAmount} currency={doc.currency} />}
          />
          {isPosted ? (
            <>
              <DetailField
                label={t("purchaseReturns.view.applied")}
                value={<Money value={doc.appliedAmount} currency={doc.currency} />}
              />
              <DetailField
                label={t("purchaseReturns.view.unapplied")}
                value={<Money value={doc.unappliedAmount} currency={doc.currency} />}
              />
            </>
          ) : null}
        </div>
        <DetailField label={t("purchaseReturns.fields.reason")} value={doc.reason} />
        {doc.notes ? (
          <DetailField label={t("purchaseReturns.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("purchaseReturns.view.cancelReason")}
            value={doc.cancelReason}
          />
        ) : null}

        {items ? (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70">
            {items.map((item, index) => {
              const unit = item.unit ?? item.product?.unit ?? "";
              return (
                <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {item.product?.name ?? item.productId}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {`${item.quantity} ${unit}`.trim()}
                      {" × "}
                      <Money value={item.unitCost} currency={doc.currency} />
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    <Money value={item.lineTotal} currency={doc.currency} />
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending
              ? t("purchaseReturns.items.loading")
              : t("purchaseReturns.items.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
