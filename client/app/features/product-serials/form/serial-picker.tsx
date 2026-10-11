import { EProductSerialStatus } from "@payback-billing/contracts";
import { Checkbox } from "~/components/ui/checkbox";
import { Label } from "~/components/ui/label";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { productSerialsService } from "../api";
import { productSerialKeys } from "../query-keys";

/** How many in-stock units the picker lists at once. */
const LIMIT = 200;

/**
 * The units of a serial-tracked product that are in stock, to tick the ones
 * being sold. A sales line of such a product names its units — one per unit
 * of quantity — so the picker is where its quantity comes from.
 *
 * It fetches for itself: a line editor that shows it only knows the product.
 */
export function SerialPicker({
  productId,
  value,
  onChange,
}: {
  productId: string;
  /** The ids of the units picked. */
  value: string[];
  onChange: (serialIds: string[]) => void;
}) {
  const { t } = useI18n();
  const query = useApiQueryKeyed(
    productSerialKeys.sellable(productId),
    () =>
      productSerialsService.list({
        productId,
        status: EProductSerialStatus.IN_STOCK,
        limit: LIMIT,
        sortBy: "serialNo",
        sortOrder: "ASC",
      }),
    { enabled: Boolean(productId), staleTime: 30_000 },
  );
  const units = query.data?.data ?? [];
  const picked = new Set(value);
  const toggle = (id: string) =>
    onChange(picked.has(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">
        {t("productSerials.picker.label", { count: value.length })}
      </Label>
      {units.length ? (
        <div className="grid max-h-44 gap-1 overflow-y-auto rounded-md border border-border/70 p-2 sm:grid-cols-2">
          {units.map((unit) => (
            <label
              key={unit.id}
              className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted/50"
            >
              <Checkbox
                checked={picked.has(unit.id)}
                onCheckedChange={() => toggle(unit.id)}
              />
              <span className="truncate font-mono text-xs">{unit.serialNo}</span>
              {unit.warehouse?.name ? (
                <span className="ms-auto truncate text-xs text-muted-foreground">
                  {unit.warehouse.name}
                </span>
              ) : null}
            </label>
          ))}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-border/70 px-3 py-3 text-center text-xs text-muted-foreground">
          {query.isPending
            ? t("common.status.loading")
            : t("productSerials.picker.none")}
        </p>
      )}
    </div>
  );
}
