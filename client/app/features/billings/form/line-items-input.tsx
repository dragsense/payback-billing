import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EProductTrackingType,
  type IProduct,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { SerialPicker } from "~/features/product-serials";
import { useI18n } from "~/hooks";

export type LineItemDraft = {
  description: string;
  quantity: string;
  unitPrice: string;
  notes: string;
  isTaxable: boolean;
  /** The product sold on this line; blank for a free-text line. */
  productId: string;
  /** For a serial-tracked product: the units being sold, one per unit. */
  serialIds?: string[];
};

export const emptyLineItem = (): LineItemDraft => ({
  description: "",
  quantity: "1",
  unitPrice: "0",
  notes: "",
  isTaxable: false,
  productId: "",
});

const lineTotal = (item: LineItemDraft) =>
  Number(item.quantity || 0) * Number(item.unitPrice || 0);

/**
 * Line items live in the billing form as a plain list — one row each, with
 * edit and delete. Adding or editing a row opens a small modal holding just
 * that row's fields, so the billing form itself stays readable however many
 * lines there are.
 */
export function LineItemsInput({
  items,
  onChange,
  products,
  onProductSearch,
  serialTracking = false,
}: {
  items: LineItemDraft[];
  onChange: (items: LineItemDraft[]) => void;
  /**
   * Products a line may name. Passed only where the business keeps stock —
   * without it the picker is not shown and every line is free text.
   */
  products?: IProduct[];
  onProductSearch?: (text: string) => void;
  /** The business tracks serial numbers — a serial item's units are picked. */
  serialTracking?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  // Amounts here are pre-currency — the form still owns the currency select,
  // so these previews stay plain numbers.
  const amount = (value: number) => <Money value={value} />;

  /** `null` = closed, `-1` = adding, otherwise the index being edited. */
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<LineItemDraft>(emptyLineItem());

  const openAdd = () => {
    setDraft(emptyLineItem());
    setEditing(-1);
  };
  const openEdit = (index: number) => {
    setDraft(items[index]);
    setEditing(index);
  };
  // A serial-tracked product is sold unit by unit: the line names which.
  const serialProduct =
    serialTracking &&
    products?.find((product) => product.id === draft.productId)
      ?.trackingType === EProductTrackingType.SERIAL;
  const needsSerials = serialProduct && !draft.serialIds?.length;
  const save = () => {
    if (!draft.description.trim() || needsSerials) return;
    onChange(
      editing === -1
        ? [...items, draft]
        : items.map((item, i) => (i === editing ? draft : item)),
    );
    setEditing(null);
  };
  const remove = (index: number) =>
    onChange(items.filter((_, i) => i !== index));

  const subtotal = items.reduce((sum, item) => sum + lineTotal(item), 0);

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
                  {item.description}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {t("billings.fields.quantity")} {item.quantity} ·{" "}
                  {t("billings.fields.unitPrice")} {amount(Number(item.unitPrice || 0))}
                  {item.isTaxable ? ` · ${t("billings.fields.taxable")}` : ""}
                  {item.notes ? ` · ${item.notes}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {amount(lineTotal(item))}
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
                  onClick={() => remove(index)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
          {t("billings.detail.noLineItems")}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={openAdd}>
          <Plus className="size-3.5" />
          {t("billings.create.lineItem.add")}
        </Button>
        {items.length ? (
          <p className="text-sm text-muted-foreground">
            {t("billings.totals.subtotal")}{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {amount(subtotal)}
            </span>
          </p>
        ) : null}
      </div>

      {editing !== null ? (
        <Modal
          open
          title={
            editing === -1
              ? t("billings.create.lineItem.add")
              : t("billings.create.lineItem.edit")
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
              <Button
                type="button"
                onClick={save}
                disabled={!draft.description.trim()}
              >
                {t("common.actions.save")}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {products ? (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("billings.create.lineItem.product")}
                </Label>
                <Combobox
                  options={[
                    {
                      value: "",
                      label: t("billings.create.lineItem.productPlaceholder"),
                    },
                    ...products.map((product) => ({
                      value: product.id,
                      label: product.name,
                      description: product.trackInventory
                        ? t("billings.create.lineItem.inStock", {
                            quantity: product.quantityOnHand,
                          })
                        : (product.sku ?? undefined),
                    })),
                  ]}
                  value={draft.productId}
                  onChange={(productId) => {
                    const product = products.find((p) => p.id === productId);
                    // Choosing a product fills in what it is and what it sells for.
                    setDraft({
                      ...draft,
                      productId,
                      // Another product's units are not this one's.
                      serialIds: [],
                      ...(product
                        ? {
                            description: product.name,
                            unitPrice: String(product.unitPrice),
                          }
                        : {}),
                    });
                  }}
                  onSearchChange={onProductSearch}
                  placeholder={t("billings.create.lineItem.productPlaceholder")}
                />
                <p className="text-xs leading-tight text-muted-foreground">
                  {t("billings.create.lineItem.productHint")}
                </p>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("common.fields.description")}
              </Label>
              <Input
                autoFocus
                placeholder={t("billings.create.lineItem.description")}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("billings.fields.quantity")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.quantity}
                  onChange={(e) =>
                    setDraft({ ...draft, quantity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("billings.fields.unitPrice")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.unitPrice}
                  onChange={(e) =>
                    setDraft({ ...draft, unitPrice: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("common.fields.amount")}
                </Label>
                <div className="flex h-9 items-center rounded-md border border-dashed border-border bg-muted/30 px-3 text-sm font-semibold tabular-nums">
                  {amount(lineTotal(draft))}
                </div>
              </div>
            </div>

            {serialProduct ? (
              <SerialPicker
                productId={draft.productId}
                value={draft.serialIds ?? []}
                // One unit per serial number, so picking them sets the quantity.
                onChange={(serialIds) =>
                  setDraft({
                    ...draft,
                    serialIds,
                    quantity: String(serialIds.length || 1),
                  })
                }
              />
            ) : null}

            <div className="flex items-start gap-3 rounded-lg border border-border/70 p-3">
              <Switch
                id="line-item-taxable"
                checked={draft.isTaxable}
                onCheckedChange={(checked) =>
                  setDraft({ ...draft, isTaxable: checked })
                }
              />
              <div className="space-y-0.5">
                <label
                  htmlFor="line-item-taxable"
                  className="cursor-pointer text-sm font-medium select-none"
                >
                  {t("billings.fields.taxable")}
                </label>
                <p className="text-xs leading-tight text-muted-foreground">
                  {t("billings.create.lineItem.taxableHint")}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("common.fields.notes")}
              </Label>
              <Textarea
                rows={4}
                className="min-h-24 resize-y"
                placeholder={t("billings.create.lineItem.notes")}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
