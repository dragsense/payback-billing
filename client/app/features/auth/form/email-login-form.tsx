import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  emailLoginSchema,
  type IMessageResponse,
  type IOtpChallenge,
  type TEmailLoginData,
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

/** emailLoginPageOps.emailLogin component. */
export function EmailLoginForm({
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
      title={t("auth.emailLogin.title")}
      description={t("auth.emailLogin.description")}
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.LOGIN}
          >
            {t("auth.emailLogin.passwordLink")}
          </Link>
        </p>
      }
    >
      <SchemaForm
        schema={emailLoginSchema}
        fieldConfig={{
          email: {
            label: t("auth.emailLogin.email"),
            placeholder: t("auth.emailLogin.email"),
          },
        }}
        onSubmit={async (values) => {
          setAck(null);
          const data = values as TEmailLoginData;
          await submit(data, undefined, {
            onSuccess: (res) => {
              if (isOtpChallenge(res)) {
                saveOtpChallenge(res, data.email);
                void navigate(PUBLIC_ROUTES.VERIFY_OTP, { replace: true });
                return;
              }
              setAck(
                (res as IMessageResponse).message ?? t("auth.emailLogin.sent"),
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
                  : t("auth.emailLogin.failed")}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={isPending || isSubmitting}
              className="w-full"
            >
              {isPending || isSubmitting
                ? t("auth.emailLogin.submitting")
                : t("auth.emailLogin.submit")}
            </Button>
          </>
        )}
      </SchemaForm>
    </SurfaceCard>
  );
}
