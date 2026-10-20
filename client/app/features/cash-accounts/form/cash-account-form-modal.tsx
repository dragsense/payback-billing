import {
  ECashAccountType,
  createCashAccountSchema,
  type ICashAccount,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

const FORM_ID = "cash-account-form";

function isCashAccount(value: unknown): value is ICashAccount {
  return Boolean(
    value && typeof value === "object" && "id" in value && "openingBalance" in value,
  );
}

/** Single create/edit form — edit mode when the op passes an account. */
export function CashAccountFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  // A new account starts in the currency chosen in Settings.
  const { currency: defaultCurrency } = useCurrencyFormat();
  const row = isCashAccount(payload) ? payload : null;

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(row ? "cashAccounts.edit.title" : "cashAccounts.create.title")}
      description={t("cashAccounts.create.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("cashAccounts.create.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending
              ? t("cashAccounts.create.submitting")
              : t("common.actions.save")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={FORM_ID}
        schema={createCashAccountSchema}
        defaultValues={{
          name: row?.name ?? "",
          type: row?.type ?? ECashAccountType.CASH,
          currency: (row?.currency ?? defaultCurrency) as never,
          openingBalance: row?.openingBalance ?? 0,
          bankName: row?.bankName ?? null,
          accountNo: row?.accountNo ?? null,
          isActive: row?.isActive ?? true,
        }}
        fieldConfig={{
          name: {
            label: t("cashAccounts.fields.name"),
            placeholder: t("cashAccounts.fields.namePlaceholder"),
          },
          type: {
            label: t("cashAccounts.fields.type"),
            options: Object.values(ECashAccountType).map((value) => ({
              value,
              label: t(`cashAccounts.types.${value}`),
            })),
          },
          currency: { label: t("common.fields.currency") },
          openingBalance: { label: t("cashAccounts.fields.openingBalance") },
          // Only a bank account has a bank and a number.
          bankName: {
            label: t("cashAccounts.fields.bankName"),
            hidden: (values) => values.type !== ECashAccountType.BANK,
          },
          accountNo: {
            label: t("cashAccounts.fields.accountNo"),
            hidden: (values) => values.type !== ECashAccountType.BANK,
          },
          isActive: { label: t("cashAccounts.fields.isActive") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        // The dialog's own Save button submits this form — without this,
        // SchemaForm adds a "Submit" button of its own under the fields.
        footer={null}
        onSubmit={async (values) => {
          await submit(row ? { id: row.id, ...values } : values);
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <FormSection
              title={t("cashAccounts.sections.account")}
              form={form}
              names={["name", "type", "isActive"]}
              defaultOpen
            >
              {fields.name}
              {fields.type}
              {fields.isActive}
            </FormSection>

            {/* Only a bank account has a bank and a number. */}
            {form.watch("type") === ECashAccountType.BANK ? (
              <FormSection
                title={t("cashAccounts.sections.bank")}
                form={form}
                names={["bankName", "accountNo"]}
                defaultOpen
              >
                {fields.bankName}
                {fields.accountNo}
              </FormSection>
            ) : null}

            <FormSection
              title={t("cashAccounts.sections.balance")}
              form={form}
              names={["currency", "openingBalance"]}
              defaultOpen
            >
              {fields.currency}
              {fields.openingBalance}
            </FormSection>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
