import { billingStatusChangeSchema } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import type { TranslationKey } from "~/locales";

type StatusChangePayload = {
  id: string;
  title?: string | null;
};

/**
 * Shared shell for the three non-payment status transitions (cancel / refund
 * / fail) — same body (`billingStatusChangeSchema`, an optional reason), only
 * the title/form-id differ, so each is a thin instance rather than three
 * near-identical files.
 */
function createBillingStatusChangeModal(titleKey: TranslationKey, formId: string) {
  return function BillingStatusChangeModal({
    isOpen,
    payload,
    isError,
    error,
    close,
    submit,
    isPending,
  }: MutationOpComponentProps) {
    const { t } = useI18n();
    const row = (payload ?? {}) as StatusChangePayload;

    if (!isOpen || !row.id) return null;

    return (
      <Modal
        open={isOpen}
        title={t(titleKey)}
        description={row.title ?? t("billings.statusChange.description")}
        onClose={close}
        className={MODAL_LARGE_CLASS}
        error={
          isError
            ? error instanceof Error
              ? error.message
              : t("billings.statusChange.failed")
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
              variant="destructive"
              disabled={isPending}
            >
              {isPending
                ? t("billings.statusChange.submitting")
                : t("billings.statusChange.submit")}
            </Button>
          </>
        }
      >
        <SchemaForm
          key={row.id}
          id={formId}
          schema={billingStatusChangeSchema}
          defaultValues={{ message: "" }}
          className="grid gap-4"
          onSubmit={async (values) => {
            await submit({ id: row.id, ...values });
            close();
          }}
        >
          {({ fields }) => <>{fields.message}</>}
        </SchemaForm>
      </Modal>
    );
  };
}

export const CancelBillingModal = createBillingStatusChangeModal(
  "billings.statusChange.cancelTitle",
  "cancel-billing-form",
);
export const RefundBillingModal = createBillingStatusChangeModal(
  "billings.statusChange.refundTitle",
  "refund-billing-form",
);
export const FailBillingModal = createBillingStatusChangeModal(
  "billings.statusChange.failTitle",
  "fail-billing-form",
);
