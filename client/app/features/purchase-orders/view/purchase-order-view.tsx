import type { IPurchaseOrder } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isPurchaseOrder } from "../form/purchase-order-form-modal";
import { PurchaseOrderStatusBadge } from "./purchase-order-status-badge";

/** One order, read-only: its header and how much of every line has arrived. */
export function PurchaseOrderView({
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

  // The row the list opened it with, until the full order arrives.
  const opened = isPurchaseOrder(payload) ? payload : null;
  const loaded = isPurchaseOrder(data) ? data : null;
  const doc: IPurchaseOrder | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;

  return (
    <Modal
      open={isOpen}
      title={t("purchaseOrders.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchaseOrders.loadFailed")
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
            label={t("purchaseOrders.fields.supplier")}
            value={doc.supplier?.name}
          />
          <DetailField
            label={t("purchaseOrders.fields.orderDate")}
            value={formatDate(doc.orderDate)}
          />
          <DetailField
            label={t("purchaseOrders.fields.expectedDate")}
            value={doc.expectedDate ? formatDate(doc.expectedDate) : null}
          />
          <DetailField
            label={t("purchaseOrders.fields.status")}
            value={<PurchaseOrderStatusBadge status={doc.status} />}
          />
          <DetailField
            label={t("purchaseOrders.fields.warehouse")}
            value={doc.warehouse?.name}
          />
          <DetailField
            label={t("purchaseOrders.view.subtotal")}
            value={<Money value={doc.subtotal} currency={doc.currency} />}
          />
          <DetailField
            label={t("purchaseOrders.view.tax")}
            value={<Money value={doc.taxAmount} currency={doc.currency} />}
          />
          <DetailField
            label={t("purchaseOrders.fields.total")}
            value={<Money value={doc.totalAmount} currency={doc.currency} />}
          />
        </div>
        {doc.terms ? (
          <DetailField label={t("purchaseOrders.fields.terms")} value={doc.terms} />
        ) : null}
        {doc.notes ? (
          <DetailField label={t("purchaseOrders.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("purchaseOrders.view.cancelReason")}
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
                      {" · "}
                      {t("purchaseOrders.items.received", {
                        quantity: item.receivedQty,
                      })}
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
              ? t("purchaseOrders.items.loading")
              : t("purchaseOrders.items.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
