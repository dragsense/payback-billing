import type { IOpeningStock } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isOpeningStock } from "../form/opening-stock-form-modal";
import { OpeningStockStatusBadge } from "./opening-stock-status-badge";

/** One document, read-only: its header and every line that went into stock. */
export function OpeningStockView({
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

  // The row the list opened it with, until the full document arrives.
  const opened = isOpeningStock(payload) ? payload : null;
  const loaded = isOpeningStock(data) ? data : null;
  const doc: IOpeningStock | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;

  return (
    <Modal
      open={isOpen}
      title={t("openingStocks.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("openingStocks.loadFailed")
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
            label={t("openingStocks.fields.documentDate")}
            value={formatDate(doc.documentDate)}
          />
          <DetailField
            label={t("openingStocks.fields.warehouse")}
            value={doc.warehouse?.name}
          />
          <DetailField
            label={t("openingStocks.fields.status")}
            value={<OpeningStockStatusBadge status={doc.status} />}
          />
          <DetailField
            label={t("openingStocks.fields.totalValue")}
            value={<Money value={doc.totalValue} symbol={symbol} />}
            valueClassName="font-semibold tabular-nums"
          />
        </div>
        {doc.notes ? (
          <DetailField
            label={t("openingStocks.fields.notes")}
            value={doc.notes}
          />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("openingStocks.view.cancelReason")}
            value={doc.cancelReason}
          />
        ) : null}

        {items ? (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70">
            {items.map((item, index) => {
              const baseUnit = item.product?.unit ?? "";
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
                      {t("openingStocks.items.quantity")} {item.quantity}{" "}
                      {item.unit ?? baseUnit}
                      {/* A carton line also says how many pieces it put in. */}
                      {item.unit
                        ? ` ${t("openingStocks.view.inBase", {
                            quantity: item.baseQuantity,
                            unit: baseUnit,
                          })}`
                        : ""}{" "}
                      · {t("openingStocks.items.unitCost")}{" "}
                      {<Money value={item.unitCost} symbol={symbol} />}
                      {item.batchNo
                        ? ` · ${t("openingStocks.items.batchNo")} ${item.batchNo}`
                        : ""}
                      {item.expiryDate
                        ? ` · ${t("openingStocks.items.expiryDate")} ${formatDate(item.expiryDate)}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {<Money value={item.lineValue} symbol={symbol} />}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending
              ? t("openingStocks.items.loading")
              : t("openingStocks.items.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
