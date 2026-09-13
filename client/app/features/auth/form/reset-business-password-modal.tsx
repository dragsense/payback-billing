import {
  resetBusinessPasswordSchema,
  type TResetBusinessPasswordData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

/**
 * Platform owner sets a new password for a business owner. Opened with
 * `{ businessId, email }` from the business detail page.
 */
export function ResetBusinessPasswordModal({
  isOpen,
  isError,
  error,
  payload,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const target = (payload ?? {}) as { businessId?: string; email?: string };

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businesses.resetPassword.title")}
      description={
        target.email
          ? t("businesses.resetPassword.descriptionFor", {
              email: target.email,
            })
          : t("businesses.resetPassword.description")
      }
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.resetPassword.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="reset-business-password-form"
            disabled={isPending}
          >
            {isPending
              ? t("businesses.resetPassword.submitting")
              : t("businesses.resetPassword.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        id="reset-business-password-form"
        schema={resetBusinessPasswordSchema}
        fieldConfig={{
          newPassword: { label: t("businesses.resetPassword.new") },
          confirmPassword: { label: t("businesses.resetPassword.confirm") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({
            businessId: target.businessId,
            ...(values as TResetBusinessPasswordData),
          });
          close();
        }}
      >
        {({ fields }) => (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.newPassword}
              {fields.confirmPassword}
            </div>
            <p className="text-sm text-muted-foreground">
              {t("businesses.resetPassword.note")}
            </p>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
