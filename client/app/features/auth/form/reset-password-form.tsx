import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  resetPasswordWithOtpSchema,
  type TResetPasswordWithOtpData,
} from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { clearOtpChallenge, readOtpChallenge } from "../session";
import { ResendOtpButton } from "./resend-otp-button";

/** resetPasswordPageOps.resetPassword component. */
export function ResetPasswordForm({
  store,
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [challenge, setChallenge] = useState(() => readOtpChallenge());
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const stored = readOtpChallenge();
    if (!stored) {
      void navigate(PUBLIC_ROUTES.FORGOT_PASSWORD, { replace: true });
      return;
    }
    setChallenge(stored);
  }, [navigate]);

  if (!challenge) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        {t("auth.resetPassword.loading")}
      </p>
    );
  }

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title={t("auth.resetPassword.title")}
      description={t("auth.resetPassword.description", {
        email: challenge.email ?? "",
      })}
      contentClassName="space-y-4"
      footer={
        <div className="flex w-full flex-col items-center gap-1 text-sm text-muted-foreground">
          {done ? null : (
            <ResendOtpButton
              store={store}
              challenge={challenge}
              onResent={setChallenge}
            />
          )}
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.FORGOT_PASSWORD}
          >
            {t("auth.verifyOtp.resend")}
          </Link>
        </div>
      }
    >
      {done ? (
        <p className="text-sm text-muted-foreground">{done}</p>
      ) : (
        <SchemaForm
          key={challenge.challengeId}
          schema={resetPasswordWithOtpSchema}
          defaultValues={{ challengeId: challenge.challengeId }}
          fieldConfig={{
            code: {
              label: t("auth.resetPassword.code"),
              placeholder: t("auth.resetPassword.code"),
            },
            password: {
              label: t("auth.resetPassword.password"),
              placeholder: t("auth.resetPassword.password"),
            },
          }}
          onSubmit={async (values) => {
            await submit(values as TResetPasswordWithOtpData, undefined, {
              onSuccess: (res) => {
                clearOtpChallenge();
                const message =
                  res &&
                  typeof res === "object" &&
                  "message" in res &&
                  typeof (res as { message?: unknown }).message === "string"
                    ? (res as { message: string }).message
                    : t("auth.resetPassword.success");
                setDone(message);
                window.setTimeout(() => {
                  void navigate(PUBLIC_ROUTES.LOGIN, { replace: true });
                }, 1200);
              },
            });
          }}
          className="flex flex-col gap-4"
        >
          {({ fields, isSubmitting }) => (
            <>
              {fields.challengeId}
              {fields.code}
              {fields.password}
              {isError ? (
                <p className="text-sm text-destructive" role="alert">
                  {error instanceof Error
                    ? error.message
                    : t("auth.resetPassword.failed")}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={isPending || isSubmitting}
                className="w-full"
              >
                {isPending || isSubmitting
                  ? t("auth.resetPassword.submitting")
                  : t("auth.resetPassword.submit")}
              </Button>
            </>
          )}
        </SchemaForm>
      )}
    </SurfaceCard>
  );
}
