import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type {
  IMessageResponse,
  IOtpChallenge,
  TEmailLoginData,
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

/** emailLoginPageOps.emailLogin component. */
export function EmailLoginForm({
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
    const values: TEmailLoginData = { email };
    await submit(values, undefined, {
      onSuccess: (res) => {
        if (isOtpChallenge(res)) {
          saveOtpChallenge(res, email);
          void navigate(PUBLIC_ROUTES.VERIFY_OTP, { replace: true });
          return;
        }
        setAck(
          (res as IMessageResponse).message ?? t("auth.emailLogin.sent"),
        );
      },
    });
  }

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
      <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("auth.emailLogin.email")}</Label>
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
              : t("auth.emailLogin.failed")}
          </p>
        ) : null}
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending
            ? t("auth.emailLogin.submitting")
            : t("auth.emailLogin.submit")}
        </Button>
      </form>
    </SurfaceCard>
  );
}
