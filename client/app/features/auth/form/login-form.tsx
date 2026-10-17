import { Link, useNavigate } from "react-router";
import { loginSchema, type TLoginData } from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { DEFAULT_HOME, PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isTwoFactorChallenge, saveTwoFactorChallenge } from "../session";

/** loginPageOps.login component. */
export function LoginForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title={t("auth.login.title")}
      description={t("auth.login.description")}
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.EMAIL_LOGIN}
          >
            {t("auth.login.emailCodeLink")}
          </Link>
        </p>
      }
    >
      <SchemaForm
        schema={loginSchema}
        fieldConfig={{
          email: {
            label: t("auth.login.email"),
            placeholder: t("auth.login.email"),
          },
          password: {
            label: t("auth.login.password"),
            placeholder: t("auth.login.password"),
          },
        }}
        onSubmit={async (values) => {
          await submit(values as TLoginData, undefined, {
            onSuccess: (result) => {
              if (isTwoFactorChallenge(result)) {
                saveTwoFactorChallenge(result);
                void navigate(PUBLIC_ROUTES.TWO_FACTOR);
                return;
              }
              void navigate(DEFAULT_HOME, { replace: true });
            },
          });
        }}
        className="flex flex-col gap-4"
      >
        {({ fields, isSubmitting }) => (
          <>
            {fields.email}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-end">
                <Link
                  className="text-xs text-primary underline-offset-4 hover:underline"
                  to={PUBLIC_ROUTES.FORGOT_PASSWORD}
                >
                  {t("auth.login.forgotPassword")}
                </Link>
              </div>
              {fields.password}
            </div>
            {isError ? (
              <p className="text-sm text-destructive" role="alert">
                {error instanceof Error
                  ? error.message
                  : t("auth.login.failed")}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={isPending || isSubmitting}
              className="w-full"
            >
              {isPending || isSubmitting
                ? t("auth.login.submitting")
                : t("auth.login.submit")}
            </Button>
          </>
        )}
      </SchemaForm>
    </SurfaceCard>
  );
}
