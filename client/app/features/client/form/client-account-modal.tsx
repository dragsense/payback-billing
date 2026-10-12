import { z } from "zod";
import {
  ESubscriptionBillingCurrency,
  type IClient,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useSalesSettings } from "~/features/sales-settings";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

const accountSchema = z.object({
  openingBalance: z.coerce.number(),
  openingBalanceCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  paymentTermsDays: z.coerce.number().int().min(0).max(365),
  creditLimit: z.preprocess(emptyToNull, z.coerce.number().min(0).nullable()),
});

const FORM_ID = "client-account-form";

/**
 * A client's account with the business: what they owed to begin with — where
 * their ledger starts — and, where the business uses credit control, how long
 * they are given to pay and how much they may owe. Opened with the client.
 */
export function ClientAccountModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const { creditControl } = useSalesSettings();
  const { currency: defaultCurrency } = useCurrencyFormat();
  const client = (payload ?? null) as IClient | null;

  if (!isOpen || !client) return null;

  const hasOpening = Number(client.openingBalance) !== 0;

  return (
    <Modal
      open={isOpen}
      title={t("clients.account.title")}
      description={t("clients.account.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clients.account.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending
              ? t("clients.account.submitting")
              : t("clients.account.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={client.id}
        id={FORM_ID}
        schema={accountSchema}
        defaultValues={{
          openingBalance: client.openingBalance ?? 0,
          // A client with no opening balance yet starts in the Settings currency.
          openingBalanceCurrency: (hasOpening
            ? client.openingBalanceCurrency
            : defaultCurrency) as ESubscriptionBillingCurrency,
          paymentTermsDays: client.paymentTermsDays ?? 0,
          creditLimit: client.creditLimit ?? null,
        }}
        fieldConfig={{
          openingBalance: {
            type: "number",
            label: t("clients.account.openingBalance"),
          },
          openingBalanceCurrency: {
            type: "select",
            label: t("clients.account.currency"),
            options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
              value,
              label: value,
            })),
          },
          // Terms and the limit only act where the business checks credit.
          paymentTermsDays: {
            type: "number",
            label: t("clients.account.paymentTermsDays"),
            hidden: !creditControl,
          },
          creditLimit: {
            type: "number",
            label: t("clients.account.creditLimit"),
            placeholder: t("clients.account.creditLimitPlaceholder"),
            hidden: !creditControl,
          },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          await submit({ id: client.id, ...values });
          close();
        }}
      />
      <p className="mt-3 text-xs leading-snug text-muted-foreground">
        {creditControl
          ? t("clients.account.hintCredit")
          : t("clients.account.hint")}
      </p>
    </Modal>
  );
}
