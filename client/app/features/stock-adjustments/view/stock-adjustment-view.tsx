import type { IStockAdjustment } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isStockAdjustment } from "../form/stock-adjustment-form-modal";
import { StockAdjustmentStatusBadge } from "./stock-adjustment-status-badge";

/** One adjustment, read-only: why it was made and what each line changed. */
export function StockAdjustmentView({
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

  // The row the list opened it with, until the full adjustment arrives.
  const opened = isStockAdjustment(payload) ? payload : null;
  const loaded = isStockAdjustment(data) ? data : null;
  const doc: IStockAdjustment | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;

  return (
    <Modal
      open={isOpen}
      title={t("stockAdjustments.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockAdjustments.loadFailed")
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
            label={t("stockAdjustments.fields.adjustmentDate")}
            value={formatDate(doc.adjustmentDate)}
          />
          <DetailField
            label={t("stockAdjustments.fields.reason")}
            value={t(`stockAdjustments.reasons.${doc.reason}`)}
          />
          <DetailField
            label={t("stockAdjustments.fields.warehouse")}
            value={doc.warehouse?.name}
          />
          <DetailField
            label={t("stockAdjustments.fields.status")}
            value={<StockAdjustmentStatusBadge status={doc.status} />}
          />
          {doc.totalValue !== null ? (
            <DetailField
              label={t("stockAdjustments.view.totalValue")}
              value={<Money value={doc.totalValue} symbol={symbol} />}
            />
          ) : null}
        </div>
        <DetailField label={t("stockAdjustments.fields.notes")} value={doc.notes} />
        {doc.cancelReason ? (
          <DetailField
            label={t("stockAdjustments.view.cancelReason")}
            value={doc.cancelReason}
          />
        ) : null}

        {items ? (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70">
            {items.map((item, index) => {
              const unit = item.product?.unit ?? "";
              const sign = item.quantityChange > 0 ? "+" : "";
              return (
                <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {item.product?.name ?? item.productId}
                    </p>
                    {item.value !== null ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {t("stockAdjustments.items.value")}{" "}
                        <Money value={item.value} symbol={symbol} />
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      item.quantityChange < 0 ? "text-destructive" : ""
                    }`}
                  >
                    {`${sign}${item.quantityChange} ${unit}`.trim()}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending
              ? t("stockAdjustments.items.loading")
              : t("stockAdjustments.items.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
