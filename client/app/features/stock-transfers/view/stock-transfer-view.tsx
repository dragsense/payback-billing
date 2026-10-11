import type { IStockTransfer } from "@payback-billing/contracts";
import { DetailField } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isStockTransfer } from "../form/stock-transfer-form-modal";
import { StockTransferStatusBadge } from "./stock-transfer-status-badge";

/** One transfer, read-only: where it went from and to, and what moved. */
export function StockTransferView({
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

  // The row the list opened it with, until the full transfer arrives.
  const opened = isStockTransfer(payload) ? payload : null;
  const loaded = isStockTransfer(data) ? data : null;
  const doc: IStockTransfer | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;

  return (
    <Modal
      open={isOpen}
      title={t("stockTransfers.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockTransfers.loadFailed")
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
            label={t("stockTransfers.fields.fromWarehouse")}
            value={doc.fromWarehouse?.name}
          />
          <DetailField
            label={t("stockTransfers.fields.toWarehouse")}
            value={doc.toWarehouse?.name}
          />
          <DetailField
            label={t("stockTransfers.fields.transferDate")}
            value={formatDate(doc.transferDate)}
          />
          <DetailField
            label={t("stockTransfers.fields.status")}
            value={<StockTransferStatusBadge status={doc.status} />}
          />
          <DetailField
            label={t("stockTransfers.view.dispatchedAt")}
            value={doc.dispatchedAt ? formatDate(doc.dispatchedAt) : null}
          />
          <DetailField
            label={t("stockTransfers.view.receivedAt")}
            value={doc.receivedAt ? formatDate(doc.receivedAt) : null}
          />
        </div>
        {doc.notes ? (
          <DetailField label={t("stockTransfers.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("stockTransfers.view.cancelReason")}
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
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">
                    {item.product?.name ?? item.productId}
                  </p>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {`${item.quantity} ${unit}`.trim()}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending
              ? t("stockTransfers.items.loading")
              : t("stockTransfers.items.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
