import { useEffect, useRef } from "react";
import {
  baseCurrencyRate,
  type IPendingPurchaseOrderItem,
  type IProduct,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { PENDING_ORDER_ITEMS_OP } from "~/features/purchase-orders/ops/bundles";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";
import type { GoodsReceiptItemDraft } from "./goods-receipt-items-input";

/**
 * The order's rate after its discount, in the base currency a receipt is
 * valued in — what the goods should cost. The server works the same figure
 * out again when the receipt is saved.
 */
const netRate = (line: IPendingPurchaseOrderItem) =>
  Math.round(
    line.unitCost *
      (100 - line.discountPercent) *
      (baseCurrencyRate(
        line.purchaseOrder.currency,
        line.purchaseOrder.conversionRate,
      ) ?? 1) *
      10_000,
  ) / 1_000_000;

/**
 * The supplier's ordered goods that have not arrived yet — each can be added
 * as a line of this receipt. Read from the purchase-orders bundle the page
 * listed; it refetches for whichever supplier the form has chosen. Shows
 * nothing when the supplier has no open orders, unless the business receives
 * only against orders.
 */
export function PendingOrderLines({
  store,
  supplierId,
  items,
  onAdd,
  onSupplierChange,
  required,
}: {
  store: OpsStore;
  supplierId: string;
  /** Lines already on the receipt — an order line is offered once. */
  items: GoodsReceiptItemDraft[];
  onAdd: (item: GoodsReceiptItemDraft) => void;
  /** Another supplier was chosen: their orders are not this one's lines. */
  onSupplierChange: () => void;
  /** The business receives only against orders. */
  required: boolean;
}) {
  const { t } = useI18n();
  const op = useMaybeOp(store, PENDING_ORDER_ITEMS_OP);
  const previous = useRef(supplierId);

  useEffect(() => {
    if (op?.kind === "query") op.setParams({ supplierId });
    if (previous.current && previous.current !== supplierId) onSupplierChange();
    previous.current = supplierId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId]);

  if (op?.kind !== "query" || !op.allowed) return null;

  const pending = supplierId
    ? ((op.data as IPendingPurchaseOrderItem[] | undefined) ?? [])
    : [];
  if (pending.length === 0 && !required) return null;
  const taken = new Set(items.map((item) => item.purchaseOrderItemId));

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">
        {required
          ? t("goodsReceipts.items.fromOrdersRequired")
          : t("goodsReceipts.items.fromOrders")}
      </p>
      {pending.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
          {!supplierId
            ? t("goodsReceipts.items.chooseSupplier")
            : op.isPending
              ? t("goodsReceipts.items.loading")
              : t("goodsReceipts.items.noOpenOrders")}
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
                    {t("goodsReceipts.items.pendingOnOrder", {
                      quantity: `${line.pendingQty} ${unit}`.trim(),
                      order: line.purchaseOrder.documentNo,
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
                      purchaseOrderItemId: line.id,
                      unit: line.unit ?? "",
                      // Everything still to arrive, at the order's rate.
                      receivedQty: String(line.pendingQty),
                      rejectedQty: "0",
                      rejectReason: "",
                      unitCost: String(netRate(line)),
                      locationId: "",
                      batchNo: "",
                      mfgDate: "",
                      expiryDate: "",
                      serials: "",
                    })
                  }
                >
                  {added
                    ? t("goodsReceipts.items.added")
                    : t("goodsReceipts.items.receiveLine")}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
