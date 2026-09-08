import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  forgotPasswordSchema,
  type IMessageResponse,
  type IOtpChallenge,
  type TForgotPasswordData,
} from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { saveOtpChallenge } from "../session";

function isOtpChallenge(res: unknown): res is IOtpChallenge {
  return (
    !!res &&
    typeof res === "object" &&
    "challengeId" in res &&
    typeof (res as IOtpChallenge).challengeId === "string"
  );
}

/** forgotPasswordPageOps.forgotPassword component. */
export function ForgotPasswordForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [ack, setAck] = useState<string | null>(null);

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title={t("auth.forgotPassword.title")}
      description={t("auth.forgotPassword.description")}
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.LOGIN}
          >
            {t("auth.forgotPassword.backToLogin")}
          </Link>
        </p>
      }
    >
      <SchemaForm
        schema={forgotPasswordSchema}
        fieldConfig={{
          email: {
            label: t("auth.forgotPassword.email"),
            placeholder: t("auth.forgotPassword.email"),
          },
        }}
        onSubmit={async (values) => {
          setAck(null);
          const data = values as TForgotPasswordData;
          await submit(data, undefined, {
            onSuccess: (res) => {
              if (isOtpChallenge(res)) {
                saveOtpChallenge(res, data.email);
                void navigate(PUBLIC_ROUTES.RESET_PASSWORD, { replace: true });
                return;
              }
              setAck(
                (res as IMessageResponse).message ??
                  t("auth.forgotPassword.sent"),
              );
            },
          });
        }}
        className="flex flex-col gap-4"
      >
        {({ fields, isSubmitting }) => (
          <>
            {fields.email}
            {ack ? (
              <p className="text-sm text-muted-foreground">{ack}</p>
            ) : null}
            {isError ? (
              <p className="text-sm text-destructive" role="alert">
                {error instanceof Error
                  ? error.message
                  : t("auth.forgotPassword.failed")}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={isPending || isSubmitting}
              className="w-full"
            >
              {isPending || isSubmitting
                ? t("auth.forgotPassword.submitting")
                : t("auth.forgotPassword.submit")}
            </Button>
          </>
        )}
      </SchemaForm>
    </SurfaceCard>
  );
}
