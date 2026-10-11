import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  EProductTrackingType,
  EStockCountStatus,
  type IStockCount,
  type IStockCountItem,
} from "@payback-billing/contracts";
import { Combobox, DetailField } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useProductOptions } from "~/features/products";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { isStockCount } from "../form/stock-count-form-modal";
import { StockCountStatusBadge } from "./stock-count-status-badge";

/** What is typed against each line, by line id. Blank is "not counted". */
type Counted = Record<string, string>;

const toCounted = (items: IStockCountItem[]): Counted =>
  Object.fromEntries(
    items.map((item) => [
      item.id,
      item.countedQty === null ? "" : String(item.countedQty),
    ]),
  );

/** Where a line is: its rack and batch, when it has them. */
const placeOf = (item: IStockCountItem) =>
  [item.location?.code, item.batch?.batchNo].filter(Boolean).join(" · ");

/**
 * The count sheet: every place the warehouse held stock when the count was
 * started, what the system had there, and what was found. Open, the "found"
 * column is typed into; posted or cancelled, it is a record.
 */
export function StockCountSheet({
  data,
  store,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const { products, search } = useProductOptions(store);
  const saveOp = useOp(store, "updateStockCount");
  const addOp = useOp(store, "addStockCountItem");

  // The row the list opened it with, until the full count arrives.
  const opened = isStockCount(payload) ? payload : null;
  const loaded = isStockCount(data) ? data : null;
  const doc: IStockCount | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  const items = doc && loaded?.id === doc.id ? (loaded.items ?? null) : null;

  const [counted, setCounted] = useState<Counted>({});
  const [found, setFound] = useState({ productId: "", quantity: "" });

  // Typed-in quantities follow the saved ones whenever the count reloads —
  // after a save, or after a product is added to it.
  useEffect(() => {
    if (items) setCounted(toCounted(items));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded?.id, loaded?.updatedAt, items?.length]);

  if (!isOpen || !doc) return null;

  const editable =
    doc.status === EStockCountStatus.DRAFT &&
    saveOp.allowed &&
    saveOp.kind === "mutation";
  const dirty = (items ?? []).some(
    (item) =>
      (counted[item.id] ?? "") !==
      (item.countedQty === null ? "" : String(item.countedQty)),
  );

  const save = () => {
    if (saveOp.kind !== "mutation" || !items) return;
    void saveOp
      .run({
        id: doc.id,
        items: items.map((item) => ({
          id: item.id,
          countedQty:
            (counted[item.id] ?? "") === "" ? null : Number(counted[item.id]),
        })),
      })
      .catch(() => {});
  };

  const addFound = () => {
    if (addOp.kind !== "mutation" || !found.productId || found.quantity === "") {
      return;
    }
    void addOp
      .run({
        id: doc.id,
        productId: found.productId,
        countedQty: Number(found.quantity),
      })
      .then(() => setFound({ productId: "", quantity: "" }))
      .catch(() => {});
  };

  /** Everything not yet counted is taken to be as the system says. */
  const fillUncounted = () =>
    setCounted((current) =>
      Object.fromEntries(
        (items ?? []).map((item) => [
          item.id,
          (current[item.id] ?? "") === ""
            ? String(item.systemQty)
            : current[item.id],
        ]),
      ),
    );

  return (
    <Modal
      open={isOpen}
      title={t("stockCounts.sheet.title", { number: doc.documentNo })}
      description={editable ? t("stockCounts.sheet.description") : undefined}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockCounts.loadFailed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.close")}
          </Button>
          {editable ? (
            <Button
              type="button"
              onClick={save}
              disabled={!dirty || saveOp.isPending}
            >
              {saveOp.isPending
                ? t("stockCounts.sheet.saving")
                : t("stockCounts.sheet.save")}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <DetailField
            label={t("stockCounts.fields.warehouse")}
            value={doc.warehouse?.name}
          />
          <DetailField
            label={t("stockCounts.fields.countDate")}
            value={formatDate(doc.countDate)}
          />
          <DetailField
            label={t("stockCounts.fields.status")}
            value={<StockCountStatusBadge status={doc.status} />}
          />
        </div>
        {doc.notes ? (
          <DetailField label={t("stockCounts.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("stockCounts.sheet.cancelReason")}
            value={doc.cancelReason}
          />
        ) : null}

        {!items ? (
          <p className="text-sm text-muted-foreground">
            {isPending ? t("stockCounts.sheet.loading") : t("stockCounts.sheet.empty")}
          </p>
        ) : (
          <>
            {editable && items.length ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={fillUncounted}
                >
                  {t("stockCounts.sheet.fillUncounted")}
                </Button>
              </div>
            ) : null}

            {items.length ? (
              <div className="overflow-x-auto rounded-xl border border-border/70">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 text-start font-medium">
                        {t("stockCounts.sheet.product")}
                      </th>
                      <th className="px-4 py-2 text-end font-medium">
                        {t("stockCounts.sheet.systemQty")}
                      </th>
                      <th className="px-4 py-2 text-end font-medium">
                        {t("stockCounts.sheet.countedQty")}
                      </th>
                      <th className="px-4 py-2 text-end font-medium">
                        {t("stockCounts.sheet.difference")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {items.map((item) => {
                      const typed = counted[item.id] ?? "";
                      const difference =
                        typed === ""
                          ? null
                          : Math.round((Number(typed) - item.systemQty) * 10_000) /
                            10_000;
                      const place = placeOf(item);
                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-2">
                            <p className="font-medium">
                              {item.product?.name ?? item.productId}
                            </p>
                            {place ? (
                              <p className="text-xs text-muted-foreground">
                                {place}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-2 text-end tabular-nums text-muted-foreground">
                            {`${item.systemQty} ${item.product?.unit ?? ""}`.trim()}
                          </td>
                          <td className="px-4 py-2 text-end">
                            {editable ? (
                              <Input
                                type="number"
                                min="0"
                                step="0.0001"
                                className="ms-auto h-8 w-28 text-end tabular-nums"
                                value={typed}
                                placeholder={t("stockCounts.sheet.notCounted")}
                                onChange={(e) =>
                                  setCounted({
                                    ...counted,
                                    [item.id]: e.target.value,
                                  })
                                }
                              />
                            ) : (
                              <span className="tabular-nums">
                                {item.countedQty ?? t("stockCounts.sheet.notCounted")}
                              </span>
                            )}
                          </td>
                          <td
                            className={`px-4 py-2 text-end font-semibold tabular-nums ${
                              difference !== null && difference < 0
                                ? "text-destructive"
                                : ""
                            }`}
                          >
                            {difference === null
                              ? t("common.status.dash")
                              : `${difference > 0 ? "+" : ""}${difference}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
                {t("stockCounts.sheet.empty")}
              </p>
            )}

            {editable && addOp.allowed && addOp.kind === "mutation" ? (
              <div className="space-y-2 rounded-xl border border-dashed border-border/70 p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("stockCounts.sheet.foundTitle")}
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-56 flex-1">
                    <Combobox
                      options={products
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
                      value={found.productId}
                      onChange={(productId) => setFound({ ...found, productId })}
                      onSearchChange={search}
                      placeholder={t("stockCounts.sheet.foundProduct")}
                    />
                  </div>
                  <Input
                    type="number"
                    min="0"
                    step="0.0001"
                    className="w-28"
                    value={found.quantity}
                    placeholder={t("stockCounts.sheet.countedQty")}
                    onChange={(e) =>
                      setFound({ ...found, quantity: e.target.value })
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      !found.productId ||
                      found.quantity === "" ||
                      addOp.isPending ||
                      dirty
                    }
                    onClick={addFound}
                  >
                    <Plus className="size-3.5" />
                    {t("stockCounts.sheet.foundAdd")}
                  </Button>
                </div>
                {dirty ? (
                  <p className="text-xs text-muted-foreground">
                    {t("stockCounts.sheet.saveFirst")}
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
