import {
  createTicketSchema,
  ETicketCategory,
  ETicketPriority,
  type ITicket,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { RichTextEditor, SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { FieldShell } from "~/lib/form";
import type { MutationOpComponentProps } from "~/ops";
import { ticketsService } from "../api";
import { TICKET_CATEGORY_KEYS, TICKET_PRIORITY_KEYS } from "../labels";

function isTicket(value: unknown): value is ITicket {
  return Boolean(value && typeof value === "object" && "id" in value && "title" in value);
}

const uploadImage = async (file: File) => (await ticketsService.uploadImage(file)).url;

/** Create a ticket, or edit its text (payload = existing ticket). */
export function TicketFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isTicket(payload) ? payload : null;
  const copy = row ? "edit" : "create";
  const formId = row ? "edit-ticket-form" : "create-ticket-form";

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(`tickets.${copy}.title`)}
      description={t(`tickets.${copy}.description`)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(`tickets.${copy}.failed`)
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? t(`tickets.${copy}.submitting`) : t(`tickets.${copy}.submit`)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={createTicketSchema}
        defaultValues={{
          title: row?.title ?? "",
          description: row?.description ?? "",
          category: row?.category ?? ETicketCategory.GENERAL,
          priority: row?.priority ?? ETicketPriority.MEDIUM,
        }}
        fieldConfig={{
          title: { label: t("tickets.fields.title") },
          description: {
            label: t("tickets.fields.description"),
            render: ({ name, meta, field, error, disabled }) => (
              <FieldShell name={name} label={meta.label} error={error}>
                <RichTextEditor
                  id={name}
                  value={field.value as string | null | undefined}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  onUploadImage={uploadImage}
                  disabled={disabled || isPending}
                  invalid={Boolean(error)}
                />
              </FieldShell>
            ),
          },
          category: {
            label: t("tickets.fields.category"),
            options: Object.values(ETicketCategory).map((value) => ({
              label: t(TICKET_CATEGORY_KEYS[value]),
              value,
            })),
          },
          priority: {
            label: t("tickets.fields.priority"),
            options: Object.values(ETicketPriority).map((value) => ({
              label: t(TICKET_PRIORITY_KEYS[value]),
              value,
            })),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit(row ? { id: row.id, ...values } : values);
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.title}
            {fields.description}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.category}
              {fields.priority}
            </div>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
