import {
  setUserPasswordSchema,
  type TSetUserPasswordData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

/**
 * An operator sets a new login password for one account — a client's portal
 * user, a staff member, an admin. Opened with `{ userId, email }`. The
 * business-owner reset has its own modal because it is addressed by business.
 */
export function SetUserPasswordModal({
  isOpen,
  isError,
  error,
  payload,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const target = (payload ?? {}) as { userId?: string; email?: string };

  if (!isOpen || !target.userId) return null;

  return (
    <Modal
      open={isOpen}
      title={t("profile.setPasswordTitle")}
      description={
        target.email
          ? t("profile.setPasswordDescriptionFor", { email: target.email })
          : t("profile.setPasswordDescription")
      }
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("profile.setPasswordFailed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="set-user-password-form"
            disabled={isPending}
          >
            {isPending
              ? t("profile.submitting")
              : t("profile.setPassword")}
          </Button>
        </>
      }
    >
      <SchemaForm
        id="set-user-password-form"
        schema={setUserPasswordSchema}
        fieldConfig={{
          newPassword: { label: t("account.password.new") },
          confirmPassword: { label: t("account.password.confirm") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({
            userId: target.userId,
            ...(values as TSetUserPasswordData),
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
              {t("profile.setPasswordNote")}
            </p>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
