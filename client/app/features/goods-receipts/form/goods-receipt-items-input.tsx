import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EProductTrackingType,
  type IGoodsReceiptItem,
  type IInventorySettings,
  type IProduct,
  type IWarehouseLocation,
  type TGoodsReceiptItemInput,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useCurrencyFormat } from "~/features/settings";
import {
  SerialNumbersField,
  isSerialTracked,
  parseSerials,
} from "~/features/products";
import { useI18n } from "~/hooks";

/** One line as it is typed — strings, turned into numbers on submit. */
export type GoodsReceiptItemDraft = {
  productId: string;
  /** Kept on the draft so a row still reads right once the picker moves on. */
  product: IProduct | null;
  /** The order line being received, when there is one. */
  purchaseOrderItemId: string;
  unit: string;
  receivedQty: string;
  rejectedQty: string;
  rejectReason: string;
  unitCost: string;
  locationId: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  /** Serial / IMEI numbers, one per line — for a serial-tracked product. */
  serials: string;
};

const emptyItem = (): GoodsReceiptItemDraft => ({
  productId: "",
  product: null,
  purchaseOrderItemId: "",
  unit: "",
  receivedQty: "1",
  rejectedQty: "0",
  rejectReason: "",
  unitCost: "0",
  locationId: "",
  batchNo: "",
  mfgDate: "",
  expiryDate: "",
  serials: "",
});

/** A saved line, back as a draft for the edit form. */
export const toItemDraft = (item: IGoodsReceiptItem): GoodsReceiptItemDraft => ({
  productId: item.productId,
  product: (item.product as IProduct | null | undefined) ?? null,
  purchaseOrderItemId: item.purchaseOrderItemId ?? "",
  unit: item.unit ?? "",
  receivedQty: String(item.receivedQty),
  rejectedQty: String(item.rejectedQty),
  rejectReason: item.rejectReason ?? "",
  unitCost: String(item.unitCost),
  locationId: item.locationId ?? "",
  batchNo: item.batchNo ?? "",
  mfgDate: item.mfgDate ?? "",
  expiryDate: item.expiryDate ?? "",
  serials: (item.serials ?? []).join("\n"),
});

export const toItemsPayload = (
  items: GoodsReceiptItemDraft[],
): TGoodsReceiptItemInput[] =>
  items
    .filter((item) => item.productId)
    .map((item) => ({
      productId: item.productId,
      purchaseOrderItemId: item.purchaseOrderItemId || null,
      locationId: item.locationId || null,
      unit: item.unit || null,
      receivedQty: Number(item.receivedQty || 0),
      rejectedQty: Number(item.rejectedQty || 0),
      rejectReason: item.rejectReason.trim() || null,
      unitCost: Number(item.unitCost || 0),
      batchNo: item.batchNo.trim() || null,
      mfgDate: item.mfgDate ? new Date(item.mfgDate) : null,
      expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
      serials: parseSerials(item.serials),
    }));

const accepted = (item: GoodsReceiptItemDraft) =>
  Math.max(0, Number(item.receivedQty || 0) - Number(item.rejectedQty || 0));

const isBatchTracked = (product: IProduct | null) =>
  product?.trackingType === EProductTrackingType.BATCH;

/**
 * The lines of a goods receipt — one row each, with edit and delete. A line
 * says what was received and how much of it was rejected; only the rest
 * enters stock. Units, racks and batch details follow the business's switches.
 */
export function GoodsReceiptItemsInput({
  items,
  onChange,
  products,
  onProductSearch,
  locations,
  settings,
}: {
  items: GoodsReceiptItemDraft[];
  onChange: (items: GoodsReceiptItemDraft[]) => void;
  products: IProduct[];
  onProductSearch: (text: string) => void;
  /** The racks of the receipt's warehouse. */
  locations: IWarehouseLocation[];
  settings: IInventorySettings;
}) {
  const { t } = useI18n();
  const { symbol } = useCurrencyFormat();
  // Previews only — the server works the stored figures out in decimals.
  const amount = (value: number) => <Money value={value} symbol={symbol} />;

  /** `null` = closed, `-1` = adding, otherwise the index being edited. */
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<GoodsReceiptItemDraft>(emptyItem());

  const openAdd = () => {
    setDraft(emptyItem());
    setEditing(-1);
  };
  const openEdit = (index: number) => {
    setDraft(items[index]);
    setEditing(index);
  };
  const rejected = Number(draft.rejectedQty || 0);
  const needsBatch = isBatchTracked(draft.product) && !draft.batchNo.trim();
  const needsReason = rejected > 0 && !draft.rejectReason.trim();
  // A serial-tracked line needs one serial number per unit it brings in.
  const serialUnits = accepted(draft);
  const needsSerials =
    isSerialTracked(draft.product) &&
    parseSerials(draft.serials).length !== serialUnits;
  const canSave =
    !needsSerials &&
    Boolean(draft.productId) &&
    Number(draft.receivedQty) > 0 &&
    rejected <= Number(draft.receivedQty) &&
    !needsBatch &&
    !needsReason;
  const save = () => {
    if (!canSave) return;
    onChange(
      editing === -1
        ? [...items, draft]
        : items.map((item, i) => (i === editing ? draft : item)),
    );
    setEditing(null);
  };

  // A line against an order takes its product, unit and rate from the order.
  const fromOrder = Boolean(draft.purchaseOrderItemId);

  const unitOptions = (product: IProduct | null) => [
    product?.unit ?? "",
    ...(product?.units ?? []).map((row) => row.unit),
  ];

  return (
    <div className="space-y-3">
      {items.length ? (
        <div className="divide-y divide-border/70 rounded-xl border border-border/70">
          {items.map((item, index) => (
            <div key={index} className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {item.product?.name ?? item.productId}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {t("goodsReceipts.items.summary", {
                    received: `${item.receivedQty}${
                      item.unit || item.product?.unit
                        ? ` ${item.unit || item.product?.unit}`
                        : ""
                    }`,
                    accepted: accepted(item),
                  })}
                  {Number(item.rejectedQty) > 0
                    ? ` · ${t("goodsReceipts.items.rejected", {
                        quantity: item.rejectedQty,
                      })}`
                    : ""}
                  {item.batchNo
                    ? ` · ${t("goodsReceipts.items.batchNo")} ${item.batchNo}`
                    : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {amount(accepted(item) * Number(item.unitCost || 0))}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={t("common.actions.edit")}
                  title={t("common.actions.edit")}
                  onClick={() => openEdit(index)}
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-destructive"
                  aria-label={t("common.actions.delete")}
                  title={t("common.actions.delete")}
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
          {t("goodsReceipts.items.empty")}
        </p>
      )}

      <Button type="button" variant="outline" size="sm" onClick={openAdd}>
        <Plus className="size-3.5" />
        {t("goodsReceipts.items.add")}
      </Button>

      {editing !== null ? (
        <Modal
          open
          title={
            editing === -1
              ? t("goodsReceipts.items.add")
              : t("goodsReceipts.items.edit")
          }
          onClose={() => setEditing(null)}
          footer={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                {t("common.actions.cancel")}
              </Button>
              <Button type="button" onClick={save} disabled={!canSave}>
                {t("common.actions.save")}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {fromOrder ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.product")}
                </Label>
                <div className="flex h-9 items-center rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-medium">
                  {draft.product?.name ?? draft.productId}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.fromOrderHint")}
                </p>
              </div>
            ) : (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("goodsReceipts.items.product")}
              </Label>
              <Combobox
                options={[
                  // The line's own product stays listed after a search moved on.
                  ...(draft.product &&
                  !products.some((p) => p.id === draft.productId)
                    ? [draft.product]
                    : []),
                  ...products,
                ]
                  // Services and serial items are not received this way.
                  .filter(
                    (product) =>
                      product.trackInventory &&
                      (settings.serialTracking ||
                        product.trackingType !== EProductTrackingType.SERIAL),
                  )
                  .map((product) => ({
                    value: product.id,
                    label: product.name,
                    description: product.sku ?? undefined,
                  }))}
                value={draft.productId}
                onChange={(productId) => {
                  const product =
                    products.find((p) => p.id === productId) ?? null;
                  setDraft({
                    ...draft,
                    productId,
                    product,
                    // Bought in the purchase unit, when the product has one.
                    unit:
                      settings.multiUnit &&
                      product?.purchaseUnit &&
                      product.units?.some((u) => u.unit === product.purchaseUnit)
                        ? product.purchaseUnit
                        : "",
                    // What it last cost is the likeliest answer.
                    unitCost: String(
                      product?.lastPurchaseRate ?? product?.costPrice ?? 0,
                    ),
                    batchNo: "",
                    mfgDate: "",
                    expiryDate: "",
                    serials: "",
                  });
                }}
                onSearchChange={onProductSearch}
                placeholder={t("goodsReceipts.items.productPlaceholder")}
              />
            </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.receivedQty")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={draft.receivedQty}
                  onChange={(e) =>
                    setDraft({ ...draft, receivedQty: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.rejectedQty")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={draft.rejectedQty}
                  aria-invalid={rejected > Number(draft.receivedQty)}
                  onChange={(e) =>
                    setDraft({ ...draft, rejectedQty: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.acceptedQty")}
                </Label>
                <div className="flex h-9 items-center rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-semibold tabular-nums">
                  {accepted(draft)}
                </div>
              </div>
            </div>

            {rejected > 0 ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.rejectReason")}
                </Label>
                <Input
                  value={draft.rejectReason}
                  aria-invalid={needsReason}
                  onChange={(e) =>
                    setDraft({ ...draft, rejectReason: e.target.value })
                  }
                />
                {needsReason ? (
                  <p className="text-xs text-destructive">
                    {t("goodsReceipts.items.needsReason")}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.unitCost")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.unitCost}
                  disabled={fromOrder}
                  onChange={(e) =>
                    setDraft({ ...draft, unitCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.value")}
                </Label>
                <div className="flex h-9 items-center rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-semibold tabular-nums">
                  {amount(accepted(draft) * Number(draft.unitCost || 0))}
                </div>
              </div>
            </div>

            {!fromOrder &&
            settings.multiUnit &&
            (draft.product?.units?.length ?? 0) > 0 ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.unit")}
                </Label>
                <Combobox
                  options={unitOptions(draft.product).map((unit, index) => ({
                    // The base unit is sent as "no unit".
                    value: index === 0 ? "" : unit,
                    label: unit || t("products.units.baseUnitFallback"),
                  }))}
                  value={draft.unit}
                  onChange={(unit) => setDraft({ ...draft, unit })}
                />
              </div>
            ) : null}

            {settings.binLocations && locations.length ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("goodsReceipts.items.rack")}
                </Label>
                <Combobox
                  options={[
                    { value: "", label: t("goodsReceipts.items.noRack") },
                    ...locations.map((location) => ({
                      value: location.id,
                      label: location.code,
                      description: location.name ?? undefined,
                    })),
                  ]}
                  value={draft.locationId}
                  onChange={(locationId) => setDraft({ ...draft, locationId })}
                />
              </div>
            ) : null}

            {isSerialTracked(draft.product) ? (
              <SerialNumbersField
                value={draft.serials}
                onChange={(serials) => setDraft({ ...draft, serials })}
                units={serialUnits}
              />
            ) : null}

            {isBatchTracked(draft.product) ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("goodsReceipts.items.batchNo")}
                    </Label>
                    <Input
                      value={draft.batchNo}
                      aria-invalid={needsBatch}
                      onChange={(e) =>
                        setDraft({ ...draft, batchNo: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("goodsReceipts.items.mfgDate")}
                    </Label>
                    <Input
                      type="date"
                      value={draft.mfgDate}
                      onChange={(e) =>
                        setDraft({ ...draft, mfgDate: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("goodsReceipts.items.expiryDate")}
                    </Label>
                    <Input
                      type="date"
                      value={draft.expiryDate}
                      onChange={(e) =>
                        setDraft({ ...draft, expiryDate: e.target.value })
                      }
                    />
                  </div>
                </div>
                {needsBatch ? (
                  <p className="text-xs text-destructive">
                    {t("goodsReceipts.items.needsBatch")}
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
