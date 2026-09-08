import { useEffect, useMemo, useState } from "react";
import {
  createBillingFormSchema,
  updateBillingSchema,
  ETaxAuthority,
  type IClient,
  type TCreateBillingLineItemData,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { clientsService } from "~/features/client";
import { lookupsService } from "~/features/lookups/api";
import type { MutationOpComponentProps } from "~/ops";
import type { IBillingWithDetails } from "../api";

const selectClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

type LineItemDraft = {
  description: string;
  quantity: string;
  unitPrice: string;
  notes: string;
  taxAuthority: ETaxAuthority;
};

const emptyLineItem = (): LineItemDraft => ({
  description: "",
  quantity: "1",
  unitPrice: "0",
  notes: "",
  taxAuthority: ETaxAuthority.NONE,
});

const CREATE_COPY = {
  title: "billings.create.title",
  description: "billings.create.description",
  submit: "billings.create.submit",
  submitting: "billings.create.submitting",
  failed: "billings.create.failed",
} as const;

const EDIT_COPY = {
  title: "billings.edit.title",
  description: "billings.edit.description",
  submit: "billings.edit.submit",
  submitting: "billings.edit.submitting",
  failed: "billings.edit.failed",
} as const;

/**
 * Single create/edit billing form — edit mode when the op passes a row.
 * Lookups, recipient picker and line items only apply while creating.
 */
export function BillingFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as Partial<IBillingWithDetails> & { id?: string };
  const isEdit = Boolean(row.id);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-billing-form" : "create-billing-form";

  const [clients, setClients] = useState<IClient[]>([]);
  const [hsCodes, setHsCodes] = useState<string[]>([]);
  const [uoms, setUoms] = useState<string[]>([]);
  const [saleTypes, setSaleTypes] = useState<string[]>([]);
  const [sros, setSros] = useState<string[]>([]);
  const [itemNos, setItemNos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    emptyLineItem(),
  ]);

  useEffect(() => {
    if (!isOpen || isEdit) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void Promise.all([
      clientsService.list({ page: 1, limit: 200 }),
      lookupsService("hs-codes").list({ page: 1, limit: 200 }),
      lookupsService("uoms").list({ page: 1, limit: 200 }),
      lookupsService("sale-types").list({ page: 1, limit: 200 }),
      lookupsService("sros").list({ page: 1, limit: 200 }),
      lookupsService("item-nos").list({ page: 1, limit: 200 }),
    ])
      .then(([clientsPage, hsPage, uomPage, saleTypePage, sroPage, itemNoPage]) => {
        if (cancelled) return;
        setClients(clientsPage.data ?? []);
        setHsCodes((hsPage.data ?? []).map((v) => v.value));
        setUoms((uomPage.data ?? []).map((v) => v.value));
        setSaleTypes((saleTypePage.data ?? []).map((v) => v.value));
        setSros((sroPage.data ?? []).map((v) => v.value));
        setItemNos((itemNoPage.data ?? []).map((v) => v.value));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : t("billings.create.loadFailed"),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isEdit]);

  useEffect(() => {
    if (isOpen) setLineItems([emptyLineItem()]);
  }, [isOpen]);

  const recipientOptions = useMemo(
    () =>
      clients.map((c) => {
        const name = [c.user?.firstName, c.user?.lastName]
          .filter(Boolean)
          .join(" ")
          .trim();
        return {
          label: name || c.user?.email || c.id,
          value: c.userId ?? c.id,
        };
      }),
    [clients],
  );

  const lookupOptions = (values: string[]) => [
    { label: t("billings.create.none"), value: "" },
    ...values.map((v) => ({ label: v, value: v })),
  ];

  const updateLineItem = (index: number, patch: Partial<LineItemDraft>) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const addLineItem = () => setLineItems((prev) => [...prev, emptyLineItem()]);

  const removeLineItem = (index: number) =>
    setLineItems((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== index) : prev,
    );

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(copy.title)}
      description={t(copy.description)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(copy.failed)
          : loadError
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending || loading}>
            {isPending ? t(copy.submitting) : t(copy.submit)}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.create.loading")}
        </p>
      ) : null}
      {!loading ? (
        <SchemaForm
          key={row.id ?? "create"}
          id={formId}
          schema={isEdit ? updateBillingSchema : createBillingFormSchema}
          defaultValues={{
            title: row.title ?? "",
            description: row.description ?? "",
            recipientUserId: row.recipientUserId ?? "",
            type: row.type,
            billingCurrency: row.billingCurrency,
            amount: Number(row.amount ?? 0),
            taxRate: Number(row.taxRate ?? 0),
            bedTax: row.bedTax != null ? Number(row.bedTax) : null,
            extraTax: row.extraTax ?? "",
            furtherTax: row.furtherTax ?? "",
            stWithheldAtSource: row.stWithheldAtSource ?? "",
            issueDate: row.issueDate ? new Date(row.issueDate) : undefined,
            dueDate: row.dueDate ? new Date(row.dueDate) : undefined,
            hsCode: "",
            uoM: "",
            saleType: "",
            sroNo: "",
            itemNo: "",
            isCashable: false,
            notes: row.notes ?? "",
          }}
          fieldConfig={
            isEdit
              ? { recipientUserId: { hidden: true } }
              : {
                  recipientUserId: {
                    label: t("billings.create.recipient"),
                    options: recipientOptions,
                  },
                  hsCode: { options: lookupOptions(hsCodes) },
                  uoM: { options: lookupOptions(uoms) },
                  saleType: { options: lookupOptions(saleTypes) },
                  sroNo: { options: lookupOptions(sros) },
                  itemNo: { options: lookupOptions(itemNos) },
                }
          }
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={async (values) => {
            if (isEdit) {
              await submit({ id: row.id, ...values });
              close();
              return;
            }
            const items: TCreateBillingLineItemData[] = lineItems
              .filter((li) => li.description.trim().length > 0)
              .map((li) => ({
                description: li.description.trim(),
                quantity: Number(li.quantity || 0),
                unitPrice: Number(li.unitPrice || 0),
                notes: li.notes.trim() ? li.notes.trim() : null,
                taxAuthority: li.taxAuthority,
              }));
            await submit({ ...values, lineItems: items });
            close();
          }}
        >
          {({ fields }) => (
            <>
              <div>
                <h3 className="text-sm font-semibold mb-3 sm:col-span-2">
                  {t("billings.create.sections.general")}
                </h3>
              </div>
              <div />
              {fields.title}
              {isEdit ? null : fields.recipientUserId}
              {fields.type}
              {fields.billingCurrency}
              {fields.issueDate}
              {fields.dueDate}
              <div className="sm:col-span-2">{fields.description}</div>

              <div className="sm:col-span-2">
                <h3 className="text-sm font-semibold mb-3 mt-2">
                  {t("billings.create.sections.amountAndTax")}
                </h3>
              </div>
              {fields.amount}
              {fields.taxRate}
              {fields.bedTax}
              {fields.extraTax}
              {fields.furtherTax}
              {fields.stWithheldAtSource}

              {isEdit ? null : (
                <>
                  <div className="sm:col-span-2">
                    <h3 className="text-sm font-semibold mb-3 mt-2">
                      {t("billings.create.sections.filingDetails")}
                    </h3>
                  </div>
                  {fields.hsCode}
                  {fields.uoM}
                  {fields.saleType}
                  {fields.sroNo}
                  {fields.itemNo}
                  <div />

                  <div className="sm:col-span-2">
                    <h3 className="text-sm font-semibold mb-3 mt-2">
                      {t("billings.create.sections.lineItems")}
                    </h3>
                    <div className="space-y-3">
                      {lineItems.map((item, index) => (
                        <div
                          key={index}
                          className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 p-3 sm:grid-cols-6"
                        >
                          <div className="sm:col-span-2">
                            <Input
                              placeholder={t(
                                "billings.create.lineItem.description",
                              )}
                              value={item.description}
                              onChange={(e) =>
                                updateLineItem(index, {
                                  description: e.target.value,
                                })
                              }
                            />
                          </div>
                          <Input
                            type="number"
                            placeholder={t("billings.fields.quantity")}
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(index, { quantity: e.target.value })
                            }
                          />
                          <Input
                            type="number"
                            placeholder={t("billings.fields.unitPrice")}
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateLineItem(index, {
                                unitPrice: e.target.value,
                              })
                            }
                          />
                          <select
                            className={selectClass}
                            value={item.taxAuthority}
                            onChange={(e) =>
                              updateLineItem(index, {
                                taxAuthority: e.target.value as ETaxAuthority,
                              })
                            }
                          >
                            {Object.values(ETaxAuthority).map((authority) => (
                              <option key={authority} value={authority}>
                                {authority}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2">
                            <Input
                              placeholder={t("billings.create.lineItem.notes")}
                              value={item.notes}
                              onChange={(e) =>
                                updateLineItem(index, { notes: e.target.value })
                              }
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => removeLineItem(index)}
                              disabled={lineItems.length <= 1}
                            >
                              {t("common.actions.delete")}
                            </Button>
                          </div>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addLineItem}
                      >
                        {t("billings.create.lineItem.add")}
                      </Button>
                    </div>
                  </div>
                </>
              )}

              {fields.isCashable}
              <div className="sm:col-span-2">{fields.notes}</div>
            </>
          )}
        </SchemaForm>
      ) : null}
    </Modal>
  );
}
