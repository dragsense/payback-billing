import { useEffect, useRef } from "react";
import type {
  IPendingGoodsReceiptItem,
  IProduct,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { PENDING_RECEIPT_ITEMS_OP } from "~/features/goods-receipts/ops/bundles";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";
import type { PurchaseItemDraft } from "./purchase-items-input";

/**
 * The supplier's received goods that are still waiting for an invoice — each
 * can be added as a line of this one. Read from the goods-receipts bundle the
 * page listed; it refetches for whichever supplier the form has chosen.
 */
export function PendingReceiptLines({
  store,
  supplierId,
  items,
  onAdd,
  onSupplierChange,
  taxRate,
}: {
  store: OpsStore;
  supplierId: string;
  /** Lines already on the invoice — a receipt line is offered once. */
  items: PurchaseItemDraft[];
  onAdd: (item: PurchaseItemDraft) => void;
  /** Another supplier was chosen: their receipts are not this one's lines. */
  onSupplierChange: () => void;
  /** The tax a new line starts with. */
  taxRate: number;
}) {
  const { t } = useI18n();
  const op = useMaybeOp(store, PENDING_RECEIPT_ITEMS_OP);
  const previous = useRef(supplierId);

  useEffect(() => {
    if (op?.kind === "query") op.setParams({ supplierId });
    if (previous.current && previous.current !== supplierId) onSupplierChange();
    previous.current = supplierId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId]);

  if (op?.kind !== "query" || !op.allowed) return null;

  const pending = supplierId
    ? ((op.data as IPendingGoodsReceiptItem[] | undefined) ?? [])
    : [];
  const taken = new Set(items.map((item) => item.goodsReceiptItemId));

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">
        {t("purchases.items.fromReceipts")}
      </p>
      {pending.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
          {!supplierId
            ? t("purchases.items.chooseSupplier")
            : op.isPending
              ? t("purchases.items.loading")
              : t("purchases.items.noPending")}
        </p>
      ) : (
        <div className="divide-y divide-border/70 rounded-xl border border-border/70">
          {pending.map((line) => {
            const added = taken.has(line.id);
            const unit = line.unit ?? line.product?.unit ?? "";
            return (
              <div key={line.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {line.product?.name ?? line.productId}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t("purchases.items.pending", {
                      quantity: `${line.pendingQty} ${unit}`.trim(),
                      receipt: line.goodsReceipt.documentNo,
                    })}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={added}
                  onClick={() =>
                    onAdd({
                      productId: line.productId,
                      product: (line.product as IProduct | null | undefined) ?? null,
                      goodsReceiptItemId: line.id,
                      unit: line.unit ?? "",
                      // Everything still uninvoiced, at the rate it was received at.
                      quantity: String(line.pendingQty),
                      unitCost: String(line.unitCost),
                      discountPercent: "0",
                      taxRate: String(taxRate),
                      retailPrice: "",
                      locationId: "",
                      batchNo: "",
                      mfgDate: "",
                      expiryDate: "",
                      serials: "",
                    })
                  }
                >
                  {added
                    ? t("purchases.items.added")
                    : t("purchases.items.addLine")}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
