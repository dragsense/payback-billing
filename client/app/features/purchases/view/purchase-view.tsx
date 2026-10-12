import type { IPurchase } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isPurchase } from "../form/purchase-form-modal";
import { PurchaseStatusBadge } from "./purchase-status-badge";

/** One invoice, read-only: who billed what, the tax on it and the total owed. */
export function PurchaseView({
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

  // The row the list opened it with, until the full invoice arrives.
  const opened = isPurchase(payload) ? payload : null;
  const loaded = isPurchase(data) ? data : null;
  const doc: IPurchase | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const items = loaded?.id === doc.id ? (loaded.items ?? []) : null;
  const amount = (value: number) => <Money value={value} currency={doc.currency} />;

  return (
    <Modal
      open={isOpen}
      title={t("purchases.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchases.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <PurchaseStatusBadge status={doc.status} />
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <DetailField
            label={t("purchases.fields.supplier")}
            value={doc.supplier?.name}
          />
          <DetailField
            label={t("purchases.fields.purchaseDate")}
            value={formatDate(doc.purchaseDate)}
          />
          <DetailField
            label={t("purchases.view.supplierInvoice")}
            value={[
              doc.supplierInvoiceNo,
              doc.supplierInvoiceDate
                ? formatDate(doc.supplierInvoiceDate)
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
          <DetailField
            label={t("purchases.fields.dueDate")}
            value={doc.dueDate ? formatDate(doc.dueDate) : null}
          />
          {doc.supplierNtn || doc.supplierStrn ? (
            <DetailField
              label="NTN / STRN"
              value={[doc.supplierNtn, doc.supplierStrn]
                .filter(Boolean)
                .join(" / ")}
            />
          ) : null}
        </div>
        {doc.notes ? (
          <DetailField label={t("purchases.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("purchases.view.cancelReason")}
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
                      {t("purchases.items.summary", {
                        quantity: `${item.quantity} ${unit}`.trim(),
                        rate: item.unitCost,
                        tax: item.taxRate,
                      })}
                      {item.discountPercent > 0
                        ? ` · ${t("purchases.items.discountPercent")} ${item.discountPercent}`
                        : ""}
                      {item.batchNo
                        ? ` · ${t("purchases.items.batchNo")} ${item.batchNo}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {amount(item.lineTotal)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending
              ? t("purchases.items.loading")
              : t("purchases.items.empty")}
          </p>
        )}

        <dl className="ml-auto grid max-w-xs gap-1 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">
              {t("purchases.totals.subtotal")}
            </dt>
            <dd className="tabular-nums">{amount(doc.subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">
              {t("purchases.totals.salesTax")}
            </dt>
            <dd className="tabular-nums">{amount(doc.salesTaxAmount)}</dd>
          </div>
          {doc.furtherTaxAmount > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("purchases.totals.furtherTax")} ({doc.furtherTaxRate}%)
              </dt>
              <dd className="tabular-nums">{amount(doc.furtherTaxAmount)}</dd>
            </div>
          ) : null}
          {(doc.extraTaxAmount ?? 0) > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("purchases.totals.extraTax")} ({doc.extraTaxRate}%)
              </dt>
              <dd className="tabular-nums">{amount(doc.extraTaxAmount ?? 0)}</dd>
            </div>
          ) : null}
          {(doc.fedAmount ?? 0) > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("purchases.totals.fed")} ({doc.fedRate}%)
              </dt>
              <dd className="tabular-nums">{amount(doc.fedAmount ?? 0)}</dd>
            </div>
          ) : null}
          {(doc.salesTaxWithheldAmount ?? 0) > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("purchases.totals.salesTaxWithheld")}
              </dt>
              <dd className="tabular-nums">{amount(-(doc.salesTaxWithheldAmount ?? 0))}</dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 border-t pt-1 font-semibold">
            <dt>{t("purchases.totals.total")}</dt>
            <dd className="tabular-nums">{amount(doc.totalAmount)}</dd>
          </div>
          {doc.paidAmount > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">
                {t("purchases.view.paid")}
              </dt>
              <dd className="tabular-nums">{amount(doc.paidAmount)}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </Modal>
  );
}
