import { Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  IPaginatedResponse,
  ISupplierProduct,
} from "@payback-billing/contracts";
import { Combobox } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { useProductOptions } from "~/features/products";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { isSupplier } from "./supplier-form-modal";

const emptyDraft = () => ({
  productId: "",
  supplierItemCode: "",
  supplierItemName: "",
  leadTimeDays: "",
  isDefault: false,
});

/**
 * The products a supplier sells: the links it has, and a row to add another.
 * Entirely optional — a link records the supplier's own code for the product
 * and what it last cost, and never gates a purchase.
 */
export function SupplierProductsModal({
  store,
  data,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatCurrency } = useCurrencyFormat();
  const { formatDate } = useDateFormat();
  const link = useOp(store, "linkSupplierProduct");
  const unlink = useOp(store, "unlinkSupplierProduct");
  const { products, search } = useProductOptions(store);
  const [draft, setDraft] = useState(emptyDraft);
  const [actionError, setActionError] = useState<string | null>(null);
  const supplier = isSupplier(payload) ? payload : null;

  if (!isOpen || !supplier) return null;
  if (link.kind !== "mutation" || unlink.kind !== "mutation") return null;

  const links =
    (data as IPaginatedResponse<ISupplierProduct> | null | undefined)?.data ??
    [];
  const linkedIds = new Set(links.map((row) => row.productId));
  const busy = link.isPending || unlink.isPending;

  const run = async (action: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t("suppliers.links.failed"),
      );
    }
  };

  const add = () =>
    run(async () => {
      await link.run({
        supplierId: supplier.id,
        productId: draft.productId,
        supplierItemCode: draft.supplierItemCode || null,
        supplierItemName: draft.supplierItemName || null,
        leadTimeDays: draft.leadTimeDays || null,
        isDefault: draft.isDefault,
      });
      setDraft(emptyDraft());
    });

  return (
    <Modal
      open={isOpen}
      title={t("suppliers.links.title", { name: supplier.name })}
      description={t("suppliers.links.description")}
      onClose={close}
      error={
        actionError ??
        (isError
          ? error instanceof Error
            ? error.message
            : t("suppliers.links.loadFailed")
          : null)
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="space-y-4">
        {links.length ? (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70">
            {links.map((row) => (
              <div key={row.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {row.product?.name ?? row.productId}
                    {row.isDefault ? (
                      <Badge variant="outline" className="ml-2">
                        {t("suppliers.links.default")}
                      </Badge>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[row.supplierItemCode, row.supplierItemName]
                      .filter(Boolean)
                      .join(" · ")}
                    {row.supplierItemCode || row.supplierItemName ? " · " : ""}
                    {row.lastPurchaseRate != null && row.lastPurchaseDate
                      ? t("suppliers.links.lastPurchase", {
                          rate: formatCurrency(row.lastPurchaseRate),
                          date: formatDate(row.lastPurchaseDate),
                        })
                      : t("suppliers.links.neverPurchased")}
                  </p>
                </div>
                {unlink.allowed ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-destructive"
                    aria-label={t("suppliers.links.remove")}
                    title={t("suppliers.links.remove")}
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        unlink.run({ supplierId: supplier.id, id: row.id }),
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
            {isPending
              ? t("common.status.loading")
              : t("suppliers.links.empty")}
          </p>
        )}

        {link.allowed ? (
          <div className="space-y-3 rounded-xl border border-border/70 p-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("suppliers.links.product")}
              </Label>
              <Combobox
                options={products
                  .filter((product) => !linkedIds.has(product.id))
                  .map((product) => ({
                    value: product.id,
                    label: product.name,
                    description: product.sku ?? undefined,
                  }))}
                value={draft.productId}
                onChange={(productId) => setDraft({ ...draft, productId })}
                onSearchChange={search}
                placeholder={t("suppliers.links.productPlaceholder")}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("suppliers.links.supplierItemCode")}
                </Label>
                <Input
                  value={draft.supplierItemCode}
                  onChange={(e) =>
                    setDraft({ ...draft, supplierItemCode: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("suppliers.links.supplierItemName")}
                </Label>
                <Input
                  value={draft.supplierItemName}
                  onChange={(e) =>
                    setDraft({ ...draft, supplierItemName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("suppliers.links.leadTimeDays")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={draft.leadTimeDays}
                  onChange={(e) =>
                    setDraft({ ...draft, leadTimeDays: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Switch
                  id="supplier-product-default"
                  checked={draft.isDefault}
                  onCheckedChange={(isDefault) =>
                    setDraft({ ...draft, isDefault })
                  }
                />
                <label
                  htmlFor="supplier-product-default"
                  className="cursor-pointer text-sm select-none"
                >
                  {t("suppliers.links.isDefault")}
                </label>
              </div>
              <Button
                type="button"
                disabled={!draft.productId || busy}
                onClick={() => void add()}
              >
                {link.isPending
                  ? t("suppliers.links.adding")
                  : t("suppliers.links.add")}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
