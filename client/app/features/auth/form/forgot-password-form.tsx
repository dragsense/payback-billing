import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type {
  IMessageResponse,
  IOtpChallenge,
  TForgotPasswordData,
} from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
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
  const [email, setEmail] = useState("");
  const [ack, setAck] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setAck(null);
    const values: TForgotPasswordData = { email };
    await submit(values, undefined, {
      onSuccess: (res) => {
        if (isOtpChallenge(res)) {
          saveOtpChallenge(res, email);
          void navigate(PUBLIC_ROUTES.RESET_PASSWORD, { replace: true });
          return;
        }
        setAck(
          (res as IMessageResponse).message ?? t("auth.forgotPassword.sent"),
        );
      },
    });
  }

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
      <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("auth.forgotPassword.email")}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        {ack ? <p className="text-sm text-muted-foreground">{ack}</p> : null}
        {isError ? (
          <p className="text-sm text-destructive" role="alert">
            {error instanceof Error
              ? error.message
              : t("auth.forgotPassword.failed")}
          </p>
        ) : null}
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending
            ? t("auth.forgotPassword.submitting")
            : t("auth.forgotPassword.submit")}
        </Button>
      </form>
    </SurfaceCard>
  );
}
