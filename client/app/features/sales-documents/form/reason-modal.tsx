import { z } from "zod";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import type { MutationOpComponentProps } from "~/ops";

const reasonSchema = z.object({ reason: z.string().trim().min(1).max(500) });

export type ReasonModalCopy = {
  /** Takes `{{number}}` — the document being cancelled. */
  title: TranslationKey;
  description: TranslationKey;
  submit: TranslationKey;
  submitting: TranslationKey;
  failed: TranslationKey;
};

/**
 * Asks why a document is being cancelled — the reason stays on it. The sales
 * documents each wrap this with their own wording.
 */
export function ReasonModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
  copy,
  formId,
}: MutationOpComponentProps & { copy: ReasonModalCopy; formId: string }) {
  const { t } = useI18n();
  const row = payload as { id?: string; documentNo?: string } | null;

  if (!isOpen || !row?.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t(copy.title, { number: row.documentNo ?? "" })}
      description={t(copy.description)}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(copy.failed)
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.back")}
          </Button>
          <Button
            type="submit"
            variant="destructive"
            form={formId}
            disabled={isPending}
          >
            {isPending ? t(copy.submitting) : t(copy.submit)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id={formId}
        schema={reasonSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("salesDocuments.reason"), type: "textarea" },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values });
          close();
        }}
      />
    </Modal>
  );
}
