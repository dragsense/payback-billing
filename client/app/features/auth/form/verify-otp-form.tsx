import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  verifyOtpSchema,
  type TVerifyOtpData,
} from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { DEFAULT_HOME, PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import {
  clearOtpChallenge,
  isTwoFactorChallenge,
  readOtpChallenge,
  saveTwoFactorChallenge,
} from "../session";
import { ResendOtpButton } from "./resend-otp-button";

/** verifyOtpPageOps.verifyOtp component. */
export function VerifyOtpForm({
  store,
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [challenge, setChallenge] = useState(() => readOtpChallenge());

  useEffect(() => {
    const stored = readOtpChallenge();
    if (!stored) {
      void navigate(PUBLIC_ROUTES.EMAIL_LOGIN, { replace: true });
      return;
    }
    setChallenge(stored);
  }, [navigate]);

  if (!challenge) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        {t("auth.verifyOtp.loading")}
      </p>
    );
  }

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title={t("auth.verifyOtp.title")}
      description={t("auth.verifyOtp.description", {
        email: challenge.email ?? "",
      })}
      contentClassName="space-y-4"
      footer={
        <div className="flex w-full flex-col items-center gap-1 text-sm text-muted-foreground">
          <ResendOtpButton
            store={store}
            challenge={challenge}
            onResent={setChallenge}
          />
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.EMAIL_LOGIN}
          >
            {t("auth.verifyOtp.resend")}
          </Link>
        </div>
      }
    >
      <SchemaForm
        key={challenge.challengeId}
        schema={verifyOtpSchema}
        defaultValues={{ challengeId: challenge.challengeId }}
        fieldConfig={{
          code: {
            label: t("auth.verifyOtp.code"),
            placeholder: t("auth.verifyOtp.codePlaceholder"),
          },
        }}
        onSubmit={async (values) => {
          await submit(values as TVerifyOtpData, undefined, {
            onSuccess: (result) => {
              clearOtpChallenge();
              // The inbox is proven; an authenticator app still owes its code.
              if (isTwoFactorChallenge(result)) {
                saveTwoFactorChallenge(result);
                void navigate(PUBLIC_ROUTES.TWO_FACTOR, { replace: true });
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
            {fields.challengeId}
            {fields.code}
            {isError ? (
              <p className="text-sm text-destructive" role="alert">
                {error instanceof Error
                  ? error.message
                  : t("auth.verifyOtp.failed")}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={isPending || isSubmitting}
              className="w-full"
            >
              {isPending || isSubmitting
                ? t("auth.verifyOtp.submitting")
                : t("auth.verifyOtp.submit")}
            </Button>
          </>
        )}
      </SchemaForm>
    </SurfaceCard>
  );
}
