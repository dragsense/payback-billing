import { sendBillingEmailSchema, type IBilling } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type SendEmailPayload = Partial<IBilling> & { id: string };

const FORM_ID = "send-billing-email-form";

/**
 * Before the invoice email goes out: who it goes to — the billed company's
 * owner unless another address is typed — and an optional note of the
 * sender's own, shown above the invoice summary.
 */
export function SendBillingEmailModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as SendEmailPayload;

  if (!isOpen || !row.id) return null;

  const ownerEmail = row.company?.user?.email ?? null;
  const companyEmail = row.company?.companyEmail ?? null;
  // One-click picks for the addresses the billing already knows.
  const suggestions = [
    ownerEmail ? { label: t("billings.email.owner"), email: ownerEmail } : null,
    companyEmail && companyEmail !== ownerEmail
      ? { label: t("billings.email.company"), email: companyEmail }
      : null,
  ].filter((s): s is { label: string; email: string } => s !== null);

  return (
    <Modal
      open={isOpen}
      title={t("billings.email.title")}
      description={row.title ?? undefined}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.email.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending ? t("billings.email.sending") : t("billings.email.send")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id={FORM_ID}
        schema={sendBillingEmailSchema}
        defaultValues={{ to: ownerEmail ?? companyEmail ?? "", message: "" }}
        fieldConfig={{
          to: { label: t("billings.email.to") },
          message: {
            label: t("billings.email.message"),
            placeholder: t("billings.email.messagePlaceholder"),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values });
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <div className="space-y-2">
              {fields.to}
              {suggestions.length ? (
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <Button
                      key={s.email}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        form.setValue("to", s.email, { shouldValidate: true })
                      }
                    >
                      {s.label}: {s.email}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
            {fields.message}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
