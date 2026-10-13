import { useState } from "react";
import type { TBillingInvoiceSettings } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import type { IBillingWithDetails } from "../api";
import { InvoiceSettingsInput } from "./invoice-options-input";

type Payload = Partial<IBillingWithDetails> & { id?: string };

export function EditInvoiceSettingsModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as Payload;
  const [invoiceSettings, setInvoiceSettings] =
    useState<TBillingInvoiceSettings>(row.invoiceSettings ?? {});

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("billings.editInvoiceSettings.title")}
      description={t("billings.editInvoiceSettings.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.editInvoiceSettings.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={() =>
              void submit({ id: row.id, invoiceSettings }).catch(() => {})
            }
          >
            {isPending
              ? t("billings.editInvoiceSettings.submitting")
              : t("billings.editInvoiceSettings.submit")}
          </Button>
        </>
      }
    >
      <InvoiceSettingsInput
        value={invoiceSettings}
        onChange={setInvoiceSettings}
      />
    </Modal>
  );
}
