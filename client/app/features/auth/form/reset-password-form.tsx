import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { TResetPasswordWithOtpData } from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { clearOtpChallenge, readOtpChallenge } from "../session";

/** resetPasswordPageOps.resetPassword component. */
export function ResetPasswordForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [challenge, setChallenge] = useState(() => readOtpChallenge());
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const stored = readOtpChallenge();
    if (!stored) {
      void navigate(PUBLIC_ROUTES.FORGOT_PASSWORD, { replace: true });
      return;
    }
    setChallenge(stored);
  }, [navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    const values: TResetPasswordWithOtpData = {
      challengeId: challenge.challengeId,
      code,
      password,
    };
    await submit(values, undefined, {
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
  }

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
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.FORGOT_PASSWORD}
          >
            {t("auth.verifyOtp.resend")}
          </Link>
        </p>
      }
    >
      {done ? (
        <p className="text-sm text-muted-foreground">{done}</p>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="code">{t("auth.resetPassword.code")}</Label>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">{t("auth.resetPassword.password")}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          {isError ? (
            <p className="text-sm text-destructive" role="alert">
              {error instanceof Error
                ? error.message
                : t("auth.resetPassword.failed")}
            </p>
          ) : null}
          <Button type="submit" disabled={isPending} className="w-full">
            {isPending
              ? t("auth.resetPassword.submitting")
              : t("auth.resetPassword.submit")}
          </Button>
        </form>
      )}
    </SurfaceCard>
  );
}
