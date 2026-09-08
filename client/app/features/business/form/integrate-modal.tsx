import { createBusinessIntegrationFormSchema } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type IntegratePayload = {
  businessId: string;
};

export function IntegrateModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as IntegratePayload;

  if (!isOpen || !row.businessId) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businesses.integrate.title")}
      description={t("businesses.integrate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.integrate.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="integrate-form" disabled={isPending}>
            {isPending
              ? t("businesses.integrate.submitting")
              : t("businesses.integrate.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        id="integrate-form"
        schema={createBusinessIntegrationFormSchema}
        defaultValues={{ businessId: row.businessId, token: "" }}
        fieldConfig={{
          type: { label: t("businesses.integrate.provider") },
          token: { label: t("businesses.integrate.token") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit(values);
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.businessId}
            {fields.type}
            {fields.token}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
