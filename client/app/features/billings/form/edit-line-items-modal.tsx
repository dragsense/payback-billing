import { useEffect, useState } from "react";
import type { TCreateBillingLineItemData } from "@payback-billing/contracts";
import { EBillingStatus, billingDisplayStatus } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useInventorySettings } from "~/features/inventory-settings";
import { useProductOptions } from "~/features/products/hooks/use-product-options";
import type { MutationOpComponentProps } from "~/ops";
import type { IBillingWithDetails } from "../api";
import {
  LineItemsInput,
  emptyLineItem,
  type LineItemDraft,
} from "./line-items-input";

type Payload = Partial<IBillingWithDetails> & { id?: string };

/** Saved line items → draft rows the input can edit. */
const toDraft = (
  items: IBillingWithDetails["lineItems"],
): LineItemDraft[] => {
  if (!items?.length) return [emptyLineItem()];
  return items.map((item) => ({
    description: item.description,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
    notes: item.notes ?? "",
    isTaxable: item.isTaxable,
    productId: item.productId ?? "",
  }));
};

/** Statuses where existing line items are locked from editing/deletion. */
const LOCKED_STATUSES: EBillingStatus[] = [
  EBillingStatus.PAID,
  EBillingStatus.PARTIALLY_PAID,
];

export function EditLineItemsModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as Payload;
  const { inventoryEnabled } = useInventorySettings();
  const productOptions = useProductOptions(store);
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([emptyLineItem()]);

  // Re-populate from the billing's saved line items every time the modal opens
  // for a (possibly different) billing. useState initializer only runs once
  // since this component is always mounted (auto: true).
  useEffect(() => {
    if (!isOpen) return;
    setLineItems(toDraft(row.lineItems));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row.id]);

  if (!isOpen || !row.id) return null;

  const hasItems = lineItems.some((li) => li.description.trim().length > 0);

  const handleSubmit = async () => {
    const items: TCreateBillingLineItemData[] = lineItems
      .filter((li) => li.description.trim().length > 0)
      .map((li) => ({
        description: li.description.trim(),
        quantity: Number(li.quantity || 1),
        unitPrice: Number(li.unitPrice || 0),
        notes: li.notes.trim() || null,
        isTaxable: li.isTaxable,
        ...(li.productId ? { productId: li.productId } : {}),
      }));
    await submit({ id: row.id, lineItems: items });
    close();
  };

  return (
    <Modal
      open={isOpen}
      title={t("billings.editLineItems.title")}
      description={t("billings.editLineItems.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.editLineItems.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={isPending || !hasItems}
            onClick={() => void handleSubmit().catch(() => {})}
          >
            {isPending
              ? t("billings.editLineItems.submitting")
              : t("billings.editLineItems.submit")}
          </Button>
        </>
      }
    >
      <LineItemsInput
        items={lineItems}
        onChange={setLineItems}
        products={inventoryEnabled ? productOptions.products : undefined}
        onProductSearch={productOptions.search}
      />
    </Modal>
  );
}
