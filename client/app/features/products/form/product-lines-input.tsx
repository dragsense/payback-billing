import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EProductTrackingType,
  type IInventorySettings,
  type IProduct,
  type IWarehouseLocation,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";

/** One line as it is typed — strings, turned into numbers on submit. */
export type ProductLineDraft = {
  productId: string;
  /** Kept on the draft so a row still reads right once the picker moves on. */
  product: IProduct | null;
  unit: string;
  quantity: string;
  unitCost: string;
  discountPercent: string;
  taxRate: string;
  locationId: string;
};

/** Which parts of a line the document uses. Everything is off unless asked for. */
export type ProductLineFields = {
  /** A unit other than the base one, where the business uses units. */
  unit?: boolean;
  unitCost?: boolean;
  discount?: boolean;
  tax?: boolean;
  rack?: boolean;
  /**
   * The quantity is a change: positive adds, negative removes. The cost then
   * only applies to a line that adds, and may be left blank.
   */
  signed?: boolean;
};

export const emptyProductLine = (
  patch: Partial<ProductLineDraft> = {},
): ProductLineDraft => ({
  productId: "",
  product: null,
  unit: "",
  quantity: "1",
  unitCost: "0",
  discountPercent: "0",
  taxRate: "0",
  locationId: "",
  ...patch,
});

/** A saved line, back as a draft for the edit form. */
export const toProductLineDraft = (item: {
  productId: string;
  product?: unknown;
  unit?: string | null;
  quantity: number;
  unitCost?: number | null;
  discountPercent?: number | null;
  taxRate?: number | null;
  locationId?: string | null;
}): ProductLineDraft => ({
  productId: item.productId,
  product: (item.product as IProduct | null | undefined) ?? null,
  unit: item.unit ?? "",
  quantity: String(item.quantity),
  unitCost: item.unitCost == null ? "" : String(item.unitCost),
  discountPercent: String(item.discountPercent ?? 0),
  taxRate: String(item.taxRate ?? 0),
  locationId: item.locationId ?? "",
});

/** A preview only — the server works the stored figures out in decimals. */
export const productLineAmount = (line: ProductLineDraft): number => {
  const net =
    Number(line.quantity || 0) *
    Number(line.unitCost || 0) *
    (1 - Number(line.discountPercent || 0) / 100);
  return net * (1 + Number(line.taxRate || 0) / 100);
};

/**
 * The lines of a stock document that only names products and quantities — an
 * order, a return, a transfer, an adjustment. One row each, with edit and
 * delete; `fields` says which of rate, discount, tax, unit and rack the
 * document has.
 */
export function ProductLinesInput({
  items,
  onChange,
  products,
  onProductSearch,
  settings,
  fields = {},
  locations = [],
  purchaseDefaults = false,
  defaultTaxRate = 0,
  emptyText,
  quantityLabel,
  rackLabel,
  currency,
}: {
  items: ProductLineDraft[];
  onChange: (items: ProductLineDraft[]) => void;
  products: IProduct[];
  onProductSearch: (text: string) => void;
  settings: IInventorySettings;
  fields?: ProductLineFields;
  /** The racks a line may name. */
  locations?: IWarehouseLocation[];
  /** Start a line in the product's purchase unit, at what it last cost. */
  purchaseDefaults?: boolean;
  defaultTaxRate?: number;
  emptyText?: string;
  quantityLabel?: string;
  rackLabel?: string;
  /**
   * The document's currency, where it has one. Without it amounts show in
   * the Settings currency — as on a stock adjustment, which has no currency
   * of its own.
   */
  currency?: string;
}) {
  const { t } = useI18n();
  const { symbol } = useCurrencyFormat();
  const unit = currency ? { currency } : { symbol };

  /** `null` = closed, `-1` = adding, otherwise the index being edited. */
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<ProductLineDraft>(emptyProductLine());

  const blank = () =>
    emptyProductLine({
      taxRate: String(fields.tax ? defaultTaxRate : 0),
      unitCost: fields.signed ? "" : "0",
    });
  const openAdd = () => {
    setDraft(blank());
    setEditing(-1);
  };
  const openEdit = (index: number) => {
    setDraft(items[index]);
    setEditing(index);
  };

  const quantity = Number(draft.quantity || 0);
  const canSave =
    Boolean(draft.productId) && (fields.signed ? quantity !== 0 : quantity > 0);
  const save = () => {
    if (!canSave) return;
    onChange(
      editing === -1
        ? [...items, draft]
        : items.map((item, i) => (i === editing ? draft : item)),
    );
    setEditing(null);
  };

  const unitOf = (line: ProductLineDraft) =>
    line.unit || line.product?.unit || "";
  const showUnit =
    fields.unit && settings.multiUnit && (draft.product?.units?.length ?? 0) > 0;
  const showRack = fields.rack && settings.binLocations && locations.length > 0;
  // A cost only means something for stock coming in.
  const showCost = fields.unitCost && (!fields.signed || quantity > 0);
  const showAmount = fields.unitCost && !fields.signed;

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
                  {fields.signed && Number(item.quantity) > 0 ? "+" : ""}
                  {`${item.quantity} ${unitOf(item)}`.trim()}
                  {showAmount ? (
                    <>
                      {" × "}
                      <Money value={Number(item.unitCost || 0)} {...unit} />
                    </>
                  ) : null}
                  {fields.discount && Number(item.discountPercent) > 0
                    ? ` · ${t("products.lines.discountShort", {
                        percent: item.discountPercent,
                      })}`
                    : ""}
                  {fields.tax && Number(item.taxRate) > 0
                    ? ` · ${t("products.lines.taxShort", {
                        percent: item.taxRate,
                      })}`
                    : ""}
                </p>
              </div>
              {showAmount ? (
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  <Money value={productLineAmount(item)} {...unit} />
                </span>
              ) : null}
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
          {emptyText ?? t("products.lines.empty")}
        </p>
      )}

      <Button type="button" variant="outline" size="sm" onClick={openAdd}>
        <Plus className="size-3.5" />
        {t("products.lines.add")}
      </Button>

      {editing !== null ? (
        <Modal
          open
          title={
            editing === -1 ? t("products.lines.add") : t("products.lines.edit")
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
                {t("products.lines.product")}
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
                  // Services hold no stock; serial items are handled one by one.
                  .filter(
                    (product) =>
                      product.trackInventory &&
                      product.trackingType !== EProductTrackingType.SERIAL,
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
                  const purchaseUnit =
                    purchaseDefaults &&
                    fields.unit &&
                    settings.multiUnit &&
                    product?.purchaseUnit &&
                    product.units?.some((u) => u.unit === product.purchaseUnit)
                      ? product.purchaseUnit
                      : "";
                  setDraft({
                    ...draft,
                    productId,
                    product,
                    unit: purchaseUnit,
                    unitCost: purchaseDefaults
                      ? String(
                          product?.lastPurchaseRate ?? product?.costPrice ?? 0,
                        )
                      : draft.unitCost,
                  });
                }}
                onSearchChange={onProductSearch}
                placeholder={t("products.lines.productPlaceholder")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {quantityLabel ?? t("products.lines.quantity")}
                </Label>
                <Input
                  type="number"
                  min={fields.signed ? undefined : "0"}
                  step="0.0001"
                  value={draft.quantity}
                  onChange={(e) =>
                    setDraft({ ...draft, quantity: e.target.value })
                  }
                />
                {fields.signed ? (
                  <p className="text-xs text-muted-foreground">
                    {t("products.lines.signedHint")}
                  </p>
                ) : null}
              </div>
              {showCost ? (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    {t("products.lines.unitCost")}
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.unitCost}
                    placeholder={
                      fields.signed ? t("products.lines.averageCost") : undefined
                    }
                    onChange={(e) =>
                      setDraft({ ...draft, unitCost: e.target.value })
                    }
                  />
                </div>
              ) : null}
            </div>

            {fields.discount || fields.tax ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {fields.discount ? (
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("products.lines.discountPercent")}
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={draft.discountPercent}
                      onChange={(e) =>
                        setDraft({ ...draft, discountPercent: e.target.value })
                      }
                    />
                  </div>
                ) : null}
                {fields.tax ? (
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t("products.lines.taxRate")}
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={draft.taxRate}
                      onChange={(e) =>
                        setDraft({ ...draft, taxRate: e.target.value })
                      }
                    />
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    {t("products.lines.amount")}
                  </Label>
                  <div className="flex h-9 items-center rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-semibold tabular-nums">
                    <Money value={productLineAmount(draft)} {...unit} />
                  </div>
                </div>
              </div>
            ) : null}

            {showUnit ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("products.lines.unit")}
                </Label>
                <Combobox
                  options={[
                    draft.product?.unit ?? "",
                    ...(draft.product?.units ?? []).map((row) => row.unit),
                  ].map((unit, index) => ({
                    // The base unit is sent as "no unit".
                    value: index === 0 ? "" : unit,
                    label: unit || t("products.units.baseUnitFallback"),
                  }))}
                  value={draft.unit}
                  onChange={(unit) => setDraft({ ...draft, unit })}
                />
              </div>
            ) : null}

            {showRack ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {rackLabel ?? t("products.lines.rack")}
                </Label>
                <Combobox
                  options={[
                    { value: "", label: t("products.lines.noRack") },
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
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
