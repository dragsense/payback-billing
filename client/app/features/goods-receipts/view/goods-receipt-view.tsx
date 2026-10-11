import type { IGoodsReceipt } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isGoodsReceipt } from "../form/goods-receipt-form-modal";
import { GoodsReceiptStatusBadge } from "./goods-receipt-status-badge";

/** One receipt, read-only: its header and what happened to every line. */
export function GoodsReceiptView({
  data,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { symbol } = useCurrencyFormat();
  const { formatDate } = useDateFormat();

  if (!isOpen) return null;

  // The row the list opened it with, until the full receipt arrives.
  const opened = isGoodsReceipt(payload) ? payload : null;
  const loaded = isGoodsReceipt(data) ? data : null;
  const doc: IGoodsReceipt | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;

  return (
    <Modal
      open={isOpen}
      title={t("goodsReceipts.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("goodsReceipts.loadFailed")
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
            label={t("goodsReceipts.fields.supplier")}
            value={doc.supplier?.name}
          />
          <DetailField
            label={t("goodsReceipts.fields.documentDate")}
            value={formatDate(doc.documentDate)}
          />
          <DetailField
            label={t("goodsReceipts.fields.warehouse")}
            value={doc.warehouse?.name}
          />
          <DetailField
            label={t("goodsReceipts.fields.status")}
            value={<GoodsReceiptStatusBadge status={doc.status} />}
          />
          <DetailField
            label={t("goodsReceipts.fields.supplierChallanNo")}
            value={doc.supplierChallanNo}
          />
          <DetailField
            label={t("goodsReceipts.fields.receivedBy")}
            value={doc.receivedBy}
          />
        </div>
        {doc.notes ? (
          <DetailField label={t("goodsReceipts.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("goodsReceipts.view.cancelReason")}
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
                      {t("goodsReceipts.items.summary", {
                        received: `${item.receivedQty} ${unit}`.trim(),
                        accepted: item.acceptedQty,
                      })}
                      {item.rejectedQty > 0
                        ? ` · ${t("goodsReceipts.items.rejected", {
                            quantity: item.rejectedQty,
                          })}${item.rejectReason ? ` (${item.rejectReason})` : ""}`
                        : ""}
                      {item.invoicedQty > 0
                        ? ` · ${t("goodsReceipts.items.invoiced", {
                            quantity: item.invoicedQty,
                          })}`
                        : ""}
                      {item.batchNo
                        ? ` · ${t("goodsReceipts.items.batchNo")} ${item.batchNo}`
                        : ""}
                      {item.expiryDate
                        ? ` · ${t("goodsReceipts.items.expiryDate")} ${formatDate(item.expiryDate)}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    <Money
                      value={item.acceptedQty * item.unitCost}
                      symbol={symbol}
                    />
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending
              ? t("goodsReceipts.items.loading")
              : t("goodsReceipts.items.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
