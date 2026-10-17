import { useEffect } from "react";
import {
  EPaymentMethod,
  refundClientReceiptSchema,
  type TRefundClientReceiptData,
} from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useCashAccountOptions } from "~/features/cash-accounts/hooks/use-cash-account-options";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isClientReceipt } from "./client-receipt-form-modal";

const FORM_ID = "refund-client-receipt-form";

/**
 * Pays part or all of a posted receipt's advance back to the client, out of
 * a cash account in the receipt's currency. Opened with the receipt.
 */
export function RefundAdvanceModal({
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
  const cash = useCashAccountOptions(store);
  const row = isClientReceipt(payload) ? payload : null;

  useEffect(() => {
    if (isOpen) cash.search("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("clientReceipts.refund.title", { number: row.documentNo })}
      description={t("clientReceipts.refund.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clientReceipts.refund.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending
              ? t("clientReceipts.refund.submitting")
              : t("clientReceipts.refund.submit")}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm">
        {t("clientReceipts.refund.available")}{" "}
        <span className="font-semibold tabular-nums">
          <Money value={row.unallocatedAmount} currency={row.currency} />
        </span>
      </p>
      <SchemaForm
        key={row.id}
        id={FORM_ID}
        schema={refundClientReceiptSchema}
        defaultValues={{
          amount: row.unallocatedAmount,
          refundDate: new Date(),
          method: EPaymentMethod.CASH,
          cashAccountId: row.cashAccountId ?? "",
          chequeNo: null,
          reference: null,
          reason: "",
        }}
        fieldConfig={{
          amount: { label: t("clientReceipts.refund.amount") },
          refundDate: {
            label: t("clientReceipts.refund.date"),
            maxDate: new Date(),
          },
          method: {
            label: t("clientReceipts.fields.method"),
            options: Object.values(EPaymentMethod).map((value) => ({
              value,
              label: t(`billings.paymentMethods.${value}`),
            })),
          },
          // Only the accounts kept in the receipt's own currency.
          cashAccountId: {
            label: t("clientReceipts.refund.cashAccount"),
            placeholder: t("cashAccounts.pickerPlaceholder"),
            options: cash.forCurrency(row.currency),
            onSearch: cash.search,
          },
          chequeNo: {
            label: t("clientReceipts.fields.chequeNo"),
            hidden: (values) => values.method !== EPaymentMethod.CHECK,
          },
          reference: {
            label: t("clientReceipts.fields.reference"),
            hidden: (values) => values.method === EPaymentMethod.CASH,
          },
          reason: { label: t("clientReceipts.refund.reason") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          await submit({
            id: row.id,
            ...values,
          } as TRefundClientReceiptData & { id: string });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.amount}
            {fields.refundDate}
            {fields.method}
            {fields.cashAccountId}
            {fields.chequeNo}
            {fields.reference}
            <div className="sm:col-span-2">{fields.reason}</div>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
