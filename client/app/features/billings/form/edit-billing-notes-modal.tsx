import { updateBillingNotesSchema } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type NotesPayload = {
  id: string;
  notes?: string | null;
};

export function EditBillingNotesModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as NotesPayload;

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("billings.editNotes.title")}
      description={t("billings.editNotes.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.editNotes.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="edit-billing-notes-form" disabled={isPending}>
            {isPending
              ? t("billings.editNotes.submitting")
              : t("billings.editNotes.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="edit-billing-notes-form"
        schema={updateBillingNotesSchema}
        defaultValues={{
          notes: row.notes ?? "",
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values });
          close();
        }}
      >
        {({ fields }) => <>{fields.notes}</>}
      </SchemaForm>
    </Modal>
  );
}
