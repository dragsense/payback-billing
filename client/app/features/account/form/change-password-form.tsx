import { useState } from "react";
import { useNavigate } from "react-router";
import {
  changePasswordSchema,
  type TChangePasswordData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { PUBLIC_ROUTES } from "~/config";
import { clearAuthCache } from "~/features/auth";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

export function ChangePasswordForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const [formKey, setFormKey] = useState(0);

  return (
    <CardPanel
      title={t("account.password.title")}
      description={t("account.password.description")}
    >
      <SchemaForm
        key={formKey}
        schema={changePasswordSchema}
        fieldConfig={{
          currentPassword: {
            label: t("account.password.current"),
          },
          newPassword: {
            label: t("account.password.new"),
          },
          confirmPassword: {
            label: t("account.password.confirm"),
          },
        }}
        onSubmit={async (values) => {
          setDone(false);
          await submit(values as TChangePasswordData, undefined, {
            onSuccess: () => {
              setDone(true);
              setFormKey((k) => k + 1);
              // The server ended every session, this one too.
              clearAuthCache();
              void navigate(PUBLIC_ROUTES.LOGIN, { replace: true });
            },
          });
        }}
        className="grid gap-4"
      >
        {({ fields, isSubmitting }) => (
          <>
            {fields.currentPassword}
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.newPassword}
              {fields.confirmPassword}
            </div>
            {isError ? (
              <p className="text-sm text-destructive">
                {error instanceof Error
                  ? error.message
                  : t("account.password.failed")}
              </p>
            ) : null}
            {done ? (
              <p className="text-sm text-muted-foreground">
                {t("account.password.saved")}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={isPending || isSubmitting}
              className="w-fit"
            >
              {isPending || isSubmitting
                ? t("account.password.submitting")
                : t("account.password.submit")}
            </Button>
          </>
        )}
      </SchemaForm>
    </CardPanel>
  );
}
