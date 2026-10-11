import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EProductTrackingType,
  type IInventorySettings,
  type IOpeningStockItem,
  type IProduct,
  type IWarehouseLocation,
  type TOpeningStockItemInput,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  SerialNumbersField,
  isSerialTracked,
  parseSerials,
} from "~/features/products";
import { useI18n } from "~/hooks";

/** One line as it is typed — strings, turned into numbers on submit. */
export type OpeningStockItemDraft = {
  productId: string;
  /** Kept on the draft so a row still reads right once the picker moves on. */
  product: IProduct | null;
  unit: string;
  quantity: string;
  unitCost: string;
  locationId: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  /** Serial / IMEI numbers, one per line — for a serial-tracked product. */
  serials: string;
};

const emptyItem = (): OpeningStockItemDraft => ({
  productId: "",
  product: null,
  unit: "",
  quantity: "1",
  unitCost: "0",
  locationId: "",
  batchNo: "",
  mfgDate: "",
  expiryDate: "",
  serials: "",
});

/** A saved line, back as a draft for the edit form. */
export const toItemDraft = (item: IOpeningStockItem): OpeningStockItemDraft => ({
  productId: item.productId,
  product: (item.product as IProduct | null | undefined) ?? null,
  unit: item.unit ?? "",
  quantity: String(item.quantity),
  unitCost: String(item.unitCost),
  locationId: item.locationId ?? "",
  batchNo: item.batchNo ?? "",
  mfgDate: item.mfgDate ?? "",
  expiryDate: item.expiryDate ?? "",
  serials: (item.serials ?? []).join("\n"),
});

export const toItemsPayload = (
  items: OpeningStockItemDraft[],
): TOpeningStockItemInput[] =>
  items
    .filter((item) => item.productId)
    .map((item) => ({
      productId: item.productId,
      locationId: item.locationId || null,
      unit: item.unit || null,
      quantity: Number(item.quantity || 0),
      unitCost: Number(item.unitCost || 0),
      batchNo: item.batchNo.trim() || null,
      mfgDate: item.mfgDate ? new Date(item.mfgDate) : null,
      expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
      serials: parseSerials(item.serials),
    }));

const lineValue = (item: OpeningStockItemDraft) =>
  Number(item.quantity || 0) * Number(item.unitCost || 0);

const isBatchTracked = (product: IProduct | null) =>
  product?.trackingType === EProductTrackingType.BATCH;

/**
 * The lines of an opening stock document — one row each, with edit and
 * delete. Adding or editing a row opens a small modal holding just that row's
 * fields. Which fields it shows follows the business's switches: units only
 * with multiple units on, a rack only with bins on, batch details only for a
 * batch-tracked product.
 */
export function OpeningStockItemsInput({
  items,
  onChange,
  products,
  onProductSearch,
  locations,
  settings,
}: {
  items: OpeningStockItemDraft[];
  onChange: (items: OpeningStockItemDraft[]) => void;
  products: IProduct[];
  onProductSearch: (text: string) => void;
  /** The racks of the document's warehouse. */
  locations: IWarehouseLocation[];
  settings: IInventorySettings;
}) {
  const { t, intlLocale } = useI18n();
  // Previews only — the server works the stored figures out in decimals.
  const amount = (value: number) => <Money value={value} />;

  /** `null` = closed, `-1` = adding, otherwise the index being edited. */
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<OpeningStockItemDraft>(emptyItem());

  const openAdd = () => {
    setDraft(emptyItem());
    setEditing(-1);
  };
  const openEdit = (index: number) => {
    setDraft(items[index]);
    setEditing(index);
  };
  const needsBatch = isBatchTracked(draft.product) && !draft.batchNo.trim();
  // A serial-tracked line needs one serial number per unit it brings in.
  const serialUnits = Number(draft.quantity || 0);
  const needsSerials =
    isSerialTracked(draft.product) &&
    parseSerials(draft.serials).length !== serialUnits;
  const canSave =
    !needsSerials &&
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

  const total = items.reduce((sum, item) => sum + lineValue(item), 0);
  const unitOptions = (product: IProduct | null) => [
    product?.unit ?? "",
    ...(product?.units ?? []).map((row) => row.unit),
  ];
  const rackLabel = (locationId: string) =>
    locations.find((location) => location.id === locationId)?.code;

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
                  {t("openingStocks.items.quantity")} {item.quantity}
                  {item.unit || item.product?.unit
                    ? ` ${item.unit || item.product?.unit}`
                    : ""}{" "}
                  · {t("openingStocks.items.unitCost")}{" "}
                  {amount(Number(item.unitCost || 0))}
                  {item.batchNo
                    ? ` · ${t("openingStocks.items.batchNo")} ${item.batchNo}`
                    : ""}
                  {item.locationId && rackLabel(item.locationId)
                    ? ` · ${t("openingStocks.items.rack")} ${rackLabel(item.locationId)}`
                    : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {amount(lineValue(item))}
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
          {t("openingStocks.items.empty")}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={openAdd}>
          <Plus className="size-3.5" />
          {t("openingStocks.items.add")}
        </Button>
        {items.length ? (
          <p className="text-sm text-muted-foreground">
            {t("openingStocks.items.total")}{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {amount(total)}
            </span>
          </p>
        ) : null}
      </div>

      {editing !== null ? (
        <Modal
          open
          title={
            editing === -1
              ? t("openingStocks.items.add")
              : t("openingStocks.items.edit")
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
                {t("openingStocks.items.product")}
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
                  // Services and serial items never enter stock this way.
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
                    unit: "",
                    // What the product already costs is the likeliest answer.
                    unitCost: String(product?.costPrice ?? 0),
                    batchNo: "",
                    mfgDate: "",
                    expiryDate: "",
                    serials: "",
                  });
                }}
                onSearchChange={onProductSearch}
                placeholder={t("openingStocks.items.productPlaceholder")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("openingStocks.items.quantity")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={draft.quantity}
                  onChange={(e) =>
                    setDraft({ ...draft, quantity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("openingStocks.items.unitCost")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.unitCost}
                  onChange={(e) =>
                    setDraft({ ...draft, unitCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("openingStocks.items.lineValue")}
                </Label>
                <div className="flex h-9 items-center rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-semibold tabular-nums">
                  {amount(lineValue(draft))}
                </div>
              </div>
            </div>

            {settings.multiUnit && (draft.product?.units?.length ?? 0) > 0 ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("openingStocks.items.unit")}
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
                  {t("openingStocks.items.rack")}
                </Label>
                <Combobox
                  options={[
                    { value: "", label: t("openingStocks.items.noRack") },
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
                      {t("openingStocks.items.batchNo")}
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
                      {t("openingStocks.items.mfgDate")}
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
                      {t("openingStocks.items.expiryDate")}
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
                    {t("openingStocks.items.needsBatch")}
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
