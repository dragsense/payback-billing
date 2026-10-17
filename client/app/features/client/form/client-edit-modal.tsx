import {
  EClientType,
  updateClientSchema,
  type IClient,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

const clientEditSchema = updateClientSchema.pick({ clientType: true });

export function ClientEditModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const client = (payload ?? null) as IClient | null;

  if (!isOpen || !client) return null;

  return (
    <Modal
      open={isOpen}
      title={t("clients.edit.title")}
      description={t("clients.edit.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clients.edit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="edit-client-form" disabled={isPending}>
            {isPending
              ? t("clients.edit.submitting")
              : t("clients.edit.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={client.id}
        id="edit-client-form"
        // The modal footer submits; no default button.
        footer={null}
        schema={clientEditSchema}
        defaultValues={{
          clientType: client.clientType ?? EClientType.B2B,
        }}
        fieldConfig={{
          clientType: {
            label: t("clients.fields.clientType"),
            options: Object.values(EClientType).map((value) => ({
              value,
              label: t(`clients.types.${value}`),
            })),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({
            id: client.id,
            clientType: values.clientType,
          });
          close();
        }}
      />
    </Modal>
  );
}
