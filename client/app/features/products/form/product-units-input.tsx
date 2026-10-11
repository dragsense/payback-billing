import { Plus, Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";

export type ProductUnitDraft = {
  unit: string;
  factor: string;
};

/** Rows that are complete enough to send — a name and a factor above zero. */
export const toUnitsPayload = (rows: ProductUnitDraft[]) =>
  rows
    .filter((row) => row.unit.trim() && Number(row.factor) > 0)
    .map((row) => ({ unit: row.unit.trim(), factor: Number(row.factor) }));

/**
 * A product's other units: each a name and how many base units it holds
 * ("carton", 24). Kept beside the form rather than in it — a list, not a flat
 * field.
 */
export function ProductUnitsInput({
  rows,
  onChange,
  baseUnit,
}: {
  rows: ProductUnitDraft[];
  onChange: (rows: ProductUnitDraft[]) => void;
  /** Shown beside each factor, so "24" reads as "24 pcs". */
  baseUnit: string;
}) {
  const { t } = useI18n();
  const patch = (index: number, change: Partial<ProductUnitDraft>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t("products.units.hint")}</p>

      {rows.length ? (
        <div className="space-y-2">
          {rows.map((row, index) => (
            <div
              key={index}
              className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
            >
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("products.units.unit")}
                </Label>
                <Input
                  value={row.unit}
                  placeholder={t("products.units.unitPlaceholder")}
                  onChange={(e) => patch(index, { unit: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("products.units.factor")} ({baseUnit})
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.000001"
                  value={row.factor}
                  onChange={(e) => patch(index, { factor: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-destructive"
                aria-label={t("common.actions.delete")}
                title={t("common.actions.delete")}
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
          {t("products.units.empty")}
        </p>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...rows, { unit: "", factor: "" }])}
      >
        <Plus className="size-3.5" />
        {t("products.units.add")}
      </Button>
    </div>
  );
}
