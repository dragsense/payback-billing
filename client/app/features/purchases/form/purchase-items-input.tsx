import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EProductTrackingType,
  type IProduct,
  type IPurchaseItem,
  type TCreatePurchaseItemData,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";

/** One line as it is typed — strings, turned into numbers on submit. */
export type PurchaseItemDraft = {
  productId: string;
  /** Kept on the draft so a row still reads right once the picker moves on. */
  product: IProduct | null;
  quantity: string;
  unitCost: string;
  discountPercent: string;
  taxRate: string;
  retailPrice: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
};

export const emptyPurchaseItem = (taxRate: number): PurchaseItemDraft => ({
  productId: "",
  product: null,
  quantity: "1",
  unitCost: "0",
  discountPercent: "0",
  taxRate: String(taxRate),
  retailPrice: "",
  batchNo: "",
  mfgDate: "",
  expiryDate: "",
});

/** A saved line, back as a draft for the edit form. */
export const toPurchaseItemDraft = (item: IPurchaseItem): PurchaseItemDraft => ({
  productId: item.productId,
  product: (item.product as IProduct | null | undefined) ?? null,
  quantity: String(item.quantity),
  unitCost: String(item.unitCost),
  discountPercent: String(item.discountPercent),
  taxRate: String(item.taxRate),
  retailPrice: item.retailPrice != null ? String(item.retailPrice) : "",
  batchNo: item.batchNo ?? "",
  mfgDate: item.mfgDate ?? "",
  expiryDate: item.expiryDate ?? "",
});

export const toPurchaseItemsPayload = (
  items: PurchaseItemDraft[],
): TCreatePurchaseItemData[] =>
  items
    .filter((item) => item.productId)
    .map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity || 0),
      unitCost: Number(item.unitCost || 0),
      discountPercent: Number(item.discountPercent || 0),
      taxRate: Number(item.taxRate || 0),
      retailPrice: item.retailPrice === "" ? null : Number(item.retailPrice),
      batchNo: item.batchNo.trim() || null,
      mfgDate: item.mfgDate ? new Date(item.mfgDate) : null,
      expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
    }));

/**
 * A line's amounts, for the preview — the same sums the server does in
 * decimals when it saves (`purchaseLineAmounts`). A retail price marks a
 * Third Schedule item: its tax is worked out of that price.
 */
export function previewLine(item: PurchaseItemDraft) {
  const quantity = Number(item.quantity || 0);
  const gross = quantity * Number(item.unitCost || 0);
  const subtotal = gross - (gross * Number(item.discountPercent || 0)) / 100;
  const rate = Number(item.taxRate || 0);
  const tax =
    item.retailPrice !== ""
      ? (quantity * Number(item.retailPrice) * rate) / (100 + rate)
      : (subtotal * rate) / 100;
  return { subtotal, tax, total: subtotal + tax };
}

const isBatchTracked = (product: IProduct | null) =>
  product?.trackingType === EProductTrackingType.BATCH;

/**
 * The lines of a purchase invoice — one row each, with edit and delete.
 *
 * A line is added by choosing a product, and carries its batch when the
 * product is batch-tracked.
 */
export function PurchaseItemsInput({
  items,
  onChange,
  products,
  onProductSearch,
  defaultTaxRate,
  currency,
}: {
  items: PurchaseItemDraft[];
  onChange: (items: PurchaseItemDraft[]) => void;
  products: IProduct[];
  onProductSearch: (text: string) => void;
  /** Sales tax a new line starts with, as a percentage. */
  defaultTaxRate: number;
  /** The invoice's currency — what its rates and amounts are in. */
  currency?: string;
}) {
  const { t } = useI18n();
  const amount = (value: number) => <Money value={value} currency={currency} />;

  /** `null` = closed, `-1` = adding, otherwise the index being edited. */
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<PurchaseItemDraft>(
    emptyPurchaseItem(defaultTaxRate),
  );

  const openAdd = () => {
    setDraft(emptyPurchaseItem(defaultTaxRate));
    setEditing(-1);
  };
  const openEdit = (index: number) => {
    setDraft(items[index]);
    setEditing(index);
  };
  const needsBatch = isBatchTracked(draft.product) && !draft.batchNo.trim();
  const canSave =
    Boolean(draft.productId) && Number(draft.quantity) > 0 && !needsBatch;
  const save = () => {
    if (!canSave) return;
    onChange(
      editing === -1
        ? [...items, draft]
        : items.map((item, i) => (i === editing ? draft : item)),
    );
    setEditing(null);
  };

  const set = (patch: Partial<PurchaseItemDraft>) =>
    setDraft({ ...draft, ...patch });
  const numberField = (
    key: "quantity" | "unitCost" | "discountPercent" | "taxRate" | "retailPrice",
    label: string,
    step: string,
  ) => (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type="number"
        min="0"
        step={step}
        value={draft[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </div>
  );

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
                  {t("purchases.items.summary", {
                    quantity: `${item.quantity}${
                      item.product?.unit ? ` ${item.product.unit}` : ""
                    }`,
                    rate: item.unitCost,
                    tax: item.taxRate || 0,
                  })}
                  {Number(item.discountPercent) > 0
                    ? ` · ${t("purchases.items.discountPercent")} ${item.discountPercent}`
                    : ""}
                  {item.batchNo
                    ? ` · ${t("purchases.items.batchNo")} ${item.batchNo}`
                    : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {amount(previewLine(item).total)}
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
          {t("purchases.items.empty")}
        </p>
      )}

      <Button type="button" variant="outline" size="sm" onClick={openAdd}>
        <Plus className="size-3.5" />
        {t("purchases.items.add")}
      </Button>

      {editing !== null ? (
        <Modal
          open
          title={
            editing === -1
              ? t("purchases.items.add")
              : t("purchases.items.edit")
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
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("purchases.items.product")}
              </Label>
              <Combobox
                  options={[
                    ...(draft.product &&
                    !products.some((p) => p.id === draft.productId)
                      ? [draft.product]
                      : []),
                    ...products,
                  ]
                    // Services hold no stock.
                    .filter((product) => product.trackInventory)
                    .map((product) => ({
                      value: product.id,
                      label: product.name,
                      description: product.sku ?? undefined,
                    }))}
                  value={draft.productId}
                  onChange={(productId) => {
                    const product =
                      products.find((p) => p.id === productId) ?? null;
                    set({
                      productId,
                      product,
                      unitCost: String(
                        product?.lastPurchaseRate ?? product?.costPrice ?? 0,
                      ),
                      batchNo: "",
                      mfgDate: "",
                      expiryDate: "",
                    });
                  }}
                  onSearchChange={onProductSearch}
                  placeholder={t("purchases.items.productPlaceholder")}
                />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {numberField("quantity", t("purchases.items.quantity"), "0.0001")}
              {numberField("unitCost", t("purchases.items.unitCost"), "0.01")}
              {numberField(
                "discountPercent",
                t("purchases.items.discountPercent"),
                "0.01",
              )}
              {numberField("taxRate", t("purchases.items.taxRate"), "0.01")}
            </div>

            <div className="space-y-1.5">
              {numberField(
                "retailPrice",
                t("purchases.items.retailPrice"),
                "0.01",
              )}
              <p className="text-xs leading-tight text-muted-foreground">
                {t("purchases.items.retailPriceHint")}
              </p>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2 text-sm">
              <span className="text-muted-foreground">
                {t("purchases.items.lineTotal")}
              </span>
              <span className="font-semibold tabular-nums">
                {amount(previewLine(draft).total)}
              </span>
            </div>

            {isBatchTracked(draft.product) ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("purchases.items.batchNo")}
                    </Label>
                    <Input
                      value={draft.batchNo}
                      aria-invalid={needsBatch}
                      onChange={(e) => set({ batchNo: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("purchases.items.mfgDate")}
                    </Label>
                    <Input
                      type="date"
                      value={draft.mfgDate}
                      onChange={(e) => set({ mfgDate: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("purchases.items.expiryDate")}
                    </Label>
                    <Input
                      type="date"
                      value={draft.expiryDate}
                      onChange={(e) => set({ expiryDate: e.target.value })}
                    />
                  </div>
                </div>
                {needsBatch ? (
                  <p className="text-xs text-destructive">
                    {t("purchases.items.needsBatch")}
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
