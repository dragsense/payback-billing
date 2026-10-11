import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  BASE_CURRENCY,
  ELandedCostChargeType,
  ELandedCostMethod,
  createLandedCostSchema,
  type ILandedCost,
  type ILandedCostTarget,
  type TCreateLandedCostData,
  type TLandedCostChargeInput,
  type TUpdateLandedCostData,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import {
  DocumentCurrencyFields,
  conversionRateFor,
  useDocumentCurrencyDefaults,
} from "~/features/purchases";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

/** The header fields — the goods and the charges are kept beside the form. */
const headerSchema = createLandedCostSchema.omit({
  charges: true,
  goodsReceiptId: true,
  purchaseId: true,
});

/** One charge as it is typed. */
type ChargeDraft = { type: ELandedCostChargeType; description: string; amount: string };

const emptyCharge = (): ChargeDraft => ({
  type: ELandedCostChargeType.FREIGHT,
  description: "",
  amount: "",
});

/** A receipt or a bill, as one value for the picker. */
const targetKey = (kind: ILandedCostTarget["kind"], id: string) => `${kind}:${id}`;

export function isLandedCost(value: unknown): value is ILandedCost {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "documentNo" in value &&
      "costDate" in value,
  );
}

const toChargesPayload = (charges: ChargeDraft[]): TLandedCostChargeInput[] =>
  charges
    .filter((charge) => Number(charge.amount) > 0)
    .map((charge) => ({
      type: charge.type,
      description: charge.description.trim() || null,
      amount: Number(charge.amount),
    }));

/** Single create/edit form — edit mode when the op passes a draft document. */
export function LandedCostFormModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const detail = useOp(store, "getLandedCost");
  const targetsOp = useOp(store, "listLandedCostTargets");
  const row = isLandedCost(payload) ? payload : null;
  // A new document starts in the Settings currency; a saved one keeps its own.
  const money = useDocumentCurrencyDefaults(row);
  const isEdit = Boolean(row);
  const formId = isEdit ? "edit-landed-cost-form" : "create-landed-cost-form";

  const loaded =
    detail.kind === "query" && isLandedCost(detail.data) ? detail.data : null;
  const saved = row && loaded?.id === row.id ? loaded : null;
  const loadingCharges = isEdit && !saved;

  const [charges, setCharges] = useState<ChargeDraft[]>([emptyCharge()]);
  const [target, setTarget] = useState("");

  useEffect(() => {
    if (!isOpen || !row) return;
    if (detail.kind === "query") detail.setParams({ id: row.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setTarget(
      row?.goodsReceiptId
        ? targetKey("goodsReceipt", row.goodsReceiptId)
        : row?.purchaseId
          ? targetKey("purchase", row.purchaseId)
          : "",
    );
    setCharges(
      saved?.charges?.length
        ? saved.charges.map((charge) => ({
            type: charge.type,
            description: charge.description ?? "",
            amount: String(charge.amount),
          }))
        : [emptyCharge()],
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id, saved?.id]);

  if (!isOpen) return null;

  const targets =
    targetsOp.kind === "query"
      ? ((targetsOp.data as ILandedCostTarget[] | undefined) ?? [])
      : [];
  const targetOptions = [
    // The document's own goods stay listed past the latest hundred.
    ...(row?.goodsReceipt &&
    !targets.some((item) => item.id === row.goodsReceiptId)
      ? [
          {
            value: targetKey("goodsReceipt", row.goodsReceipt.id),
            label: row.goodsReceipt.documentNo,
          },
        ]
      : []),
    ...(row?.purchase && !targets.some((item) => item.id === row.purchaseId)
      ? [
          {
            value: targetKey("purchase", row.purchase.id),
            label: row.purchase.documentNo,
          },
        ]
      : []),
    ...targets.map((item) => ({
      value: targetKey(item.kind, item.id),
      label: item.documentNo,
      description: item.supplierName ?? undefined,
    })),
  ];

  const payloadCharges = toChargesPayload(charges);
  const total = payloadCharges.reduce((sum, charge) => sum + charge.amount, 0);
  const setCharge = (index: number, patch: Partial<ChargeDraft>) =>
    setCharges(
      charges.map((charge, i) => (i === index ? { ...charge, ...patch } : charge)),
    );
  const copy = isEdit ? "edit" : "create";

  return (
    <Modal
      open={isOpen}
      title={t(`landedCosts.${copy}.title`)}
      description={t(`landedCosts.${copy}.description`)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(`landedCosts.${copy}.failed`)
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={
              isPending || loadingCharges || !target || payloadCharges.length === 0
            }
          >
            {isPending
              ? t(`landedCosts.${copy}.submitting`)
              : t(`landedCosts.${copy}.submit`)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={headerSchema}
        defaultValues={{
          costDate: row?.costDate ? new Date(row.costDate) : new Date(),
          method: row?.method ?? ELandedCostMethod.VALUE,
          currency: money.currency,
          conversionRate: money.conversionRate,
          notes: row?.notes ?? null,
        }}
        fieldConfig={{
          costDate: { label: t("landedCosts.fields.costDate"), maxDate: new Date() },
          method: {
            label: t("landedCosts.fields.method"),
            options: Object.values(ELandedCostMethod).map((value) => ({
              value,
              label: t(`landedCosts.methods.${value}`),
            })),
          },
          currency: { label: t("common.fields.currency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.currency === BASE_CURRENCY,
          },
          notes: { label: t("landedCosts.fields.notes") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const [kind, id] = target.split(":");
          const body = {
            ...values,
            // A document in the base currency carries no rate.
            conversionRate: conversionRateFor(
              values.currency,
              values.conversionRate,
            ),
            // The charges are on one or the other, never both.
            goodsReceiptId: kind === "goodsReceipt" ? id : null,
            purchaseId: kind === "purchase" ? id : null,
            charges: payloadCharges,
          };
          if (row) {
            await submit({ id: row.id, ...body } as TUpdateLandedCostData & {
              id: string;
            });
          } else {
            await submit(body as TCreateLandedCostData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs text-muted-foreground">
                {t("landedCosts.fields.target")}
              </Label>
              <Combobox
                options={targetOptions}
                value={target}
                onChange={setTarget}
                placeholder={t("landedCosts.fields.targetPlaceholder")}
              />
              <p className="text-xs text-muted-foreground">
                {t("landedCosts.fields.targetHint")}
              </p>
            </div>
            {fields.costDate}
            {fields.method}
            <DocumentCurrencyFields
              currencyField={fields.currency}
              rateField={fields.conversionRate}
              currency={form.watch("currency")}
              rate={form.watch("conversionRate")}
              onRate={(rate) =>
                form.setValue("conversionRate", rate, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              disabled={isPending}
            />
            <div className="sm:col-span-2">{fields.notes}</div>

            <FormSection
              title={t("landedCosts.fields.charges")}
              defaultOpen
              grid={false}
              badge={payloadCharges.length || undefined}
            >
              {loadingCharges ? (
                <p className="text-sm text-muted-foreground">
                  {t("common.status.loading")}
                </p>
              ) : (
                <div className="space-y-3">
                  {charges.map((charge, index) => (
                    <div key={index} className="flex flex-wrap items-end gap-2">
                      <div className="w-44 space-y-1.5">
                        <Label className="text-xs text-muted-foreground">
                          {t("landedCosts.charges.type")}
                        </Label>
                        <Combobox
                          options={Object.values(ELandedCostChargeType).map(
                            (value) => ({
                              value,
                              label: t(`landedCosts.chargeTypes.${value}`),
                            }),
                          )}
                          value={charge.type}
                          onChange={(type) =>
                            setCharge(index, {
                              type: type as ELandedCostChargeType,
                            })
                          }
                        />
                      </div>
                      <div className="min-w-40 flex-1 space-y-1.5">
                        <Label className="text-xs text-muted-foreground">
                          {t("landedCosts.charges.description")}
                        </Label>
                        <Input
                          value={charge.description}
                          onChange={(e) =>
                            setCharge(index, { description: e.target.value })
                          }
                        />
                      </div>
                      <div className="w-36 space-y-1.5">
                        <Label className="text-xs text-muted-foreground">
                          {t("landedCosts.charges.amount")}
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={charge.amount}
                          onChange={(e) =>
                            setCharge(index, { amount: e.target.value })
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 text-muted-foreground hover:text-destructive"
                        aria-label={t("common.actions.delete")}
                        title={t("common.actions.delete")}
                        disabled={charges.length === 1}
                        onClick={() =>
                          setCharges(charges.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCharges([...charges, emptyCharge()])}
                    >
                      <Plus className="size-3.5" />
                      {t("landedCosts.charges.add")}
                    </Button>
                    <p className="flex gap-2 text-sm font-semibold tabular-nums">
                      <span className="text-muted-foreground">
                        {t("landedCosts.fields.total")}
                      </span>
                      <Money value={total} currency={form.watch("currency")} />
                    </p>
                  </div>
                </div>
              )}
            </FormSection>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
