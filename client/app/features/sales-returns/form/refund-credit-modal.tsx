import { useEffect } from "react";
import {
  EPaymentMethod,
  refundClientReceiptSchema,
  type IBilling,
  type TRefundClientReceiptData,
} from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useCashAccountOptions } from "~/features/cash-accounts/hooks/use-cash-account-options";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { creditLeft } from "./apply-credit-modal";

const FORM_ID = "refund-credit-form";

/**
 * Pays part or all of a credit note's credit back to the client in cash, out
 * of an account in the note's currency — for a client who would rather have
 * the money than set the credit against an invoice. Opened with the note.
 */
export function RefundCreditModal({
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
  const note = (payload ?? null) as IBilling | null;

  useEffect(() => {
    if (isOpen) cash.search("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen || !note?.id) return null;
  const left = creditLeft(note);
  const currency = note.billingCurrency;

  return (
    <Modal
      open={isOpen}
      title={t("salesReturns.refund.title", {
        number: note.invoiceRef ?? note.title,
      })}
      description={t("salesReturns.refund.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("salesReturns.refund.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending || left <= 0}>
            {isPending
              ? t("clientReceipts.refund.submitting")
              : t("clientReceipts.refund.submit")}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm">
        {t("billings.fields.creditLeft")}:{" "}
        <span className="font-semibold tabular-nums">
          <Money value={left} currency={currency} />
        </span>
      </p>
      <SchemaForm
        key={note.id}
        id={FORM_ID}
        schema={refundClientReceiptSchema}
        defaultValues={{
          amount: left,
          refundDate: new Date(),
          method: EPaymentMethod.CASH,
          cashAccountId: "",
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
          // Only the accounts kept in the note's own currency.
          cashAccountId: {
            label: t("clientReceipts.refund.cashAccount"),
            placeholder: t("cashAccounts.pickerPlaceholder"),
            options: cash.forCurrency(currency),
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
            id: note.id,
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
