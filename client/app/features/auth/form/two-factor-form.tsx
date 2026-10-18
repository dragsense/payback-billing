import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  ETwoFactorMethod,
  type ITwoFactorChallenge,
  type TVerifyTwoFactorData,
} from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { DEFAULT_HOME, PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { clearTwoFactorChallenge, readTwoFactorChallenge } from "../session";

/** Server refuses resends faster than this (`OtpService.sendInPlace`). */
const COOLDOWN_SECONDS = 30;

/** twoFactorPageOps.verifyTwoFactor component — app, email or backup code. */
export function TwoFactorForm({
  store,
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const sendEmail = useOp(store, "sendTwoFactorEmail");
  const [challenge] = useState<ITwoFactorChallenge | null>(() =>
    readTwoFactorChallenge(),
  );
  const [method, setMethod] = useState<ETwoFactorMethod>(
    () => challenge?.preferredMethod ?? ETwoFactorMethod.TOTP,
  );
  const [code, setCode] = useState("");
  const [rememberDevice, setRememberDevice] = useState(false);
  // The server mails the code itself when email is the preferred method.
  const [secondsLeft, setSecondsLeft] = useState(() =>
    challenge?.preferredMethod === ETwoFactorMethod.EMAIL ? COOLDOWN_SECONDS : 0,
  );
  const [emailSent, setEmailSent] = useState(
    () => challenge?.preferredMethod === ETwoFactorMethod.EMAIL,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!challenge) void navigate(PUBLIC_ROUTES.LOGIN, { replace: true });
  }, [challenge, navigate]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [method]);

  if (!challenge || sendEmail.kind !== "mutation") return null;

  const choose = (next: ETwoFactorMethod) => {
    setMethod(next);
    setCode("");
    setNotice(null);
  };

  const onSendEmail = async () => {
    setNotice(null);
    try {
      await sendEmail.run({ challengeId: challenge.challengeId });
      setEmailSent(true);
      setSecondsLeft(COOLDOWN_SECONDS);
      setNotice(t("auth.twoFactor.emailSent", { email: challenge.emailHint ?? "" }));
    } catch (sendError) {
      setNotice(
        sendError instanceof Error ? sendError.message : t("auth.otp.resendFailed"),
      );
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const body: TVerifyTwoFactorData = {
      challengeId: challenge.challengeId,
      method,
      code: code.trim(),
      rememberDevice,
    };
    await submit(body, undefined, {
      onSuccess: () => {
        clearTwoFactorChallenge();
        void navigate(DEFAULT_HOME, { replace: true });
      },
    }).catch(() => {});
  };

  const options: { method: ETwoFactorMethod; label: string }[] = [
    ...challenge.methods.map((m) => ({
      method: m as ETwoFactorMethod,
      label:
        m === ETwoFactorMethod.TOTP
          ? t("auth.twoFactor.useApp")
          : t("auth.twoFactor.useEmail"),
    })),
    { method: ETwoFactorMethod.RECOVERY_CODE, label: t("auth.twoFactor.useRecovery") },
  ];

  const hint =
    method === ETwoFactorMethod.TOTP
      ? t("auth.twoFactor.appHint")
      : method === ETwoFactorMethod.EMAIL
        ? emailSent
          ? t("auth.twoFactor.emailHint", { email: challenge.emailHint ?? "" })
          : t("auth.twoFactor.emailNotSent", { email: challenge.emailHint ?? "" })
        : t("auth.twoFactor.recoveryHint");

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title={t("auth.twoFactor.title")}
      description={t("auth.twoFactor.description")}
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.LOGIN}
            onClick={() => clearTwoFactorChallenge()}
          >
            {t("auth.twoFactor.backToLogin")}
          </Link>
        </p>
      }
    >
      {options.length > 1 ? (
        <div
          role="tablist"
          aria-label={t("auth.twoFactor.chooseMethod")}
          className="grid gap-1 rounded-md bg-muted p-1 sm:grid-flow-col sm:auto-cols-fr"
        >
          {options.map((option) => (
            <Button
              key={option.method}
              type="button"
              role="tab"
              aria-selected={option.method === method}
              size="sm"
              variant={option.method === method ? "default" : "ghost"}
              onClick={() => choose(option.method)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      ) : null}

      <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
        <p className="text-sm text-muted-foreground">{hint}</p>
        <div className="grid gap-2">
          <Label htmlFor="two-factor-code">
            {method === ETwoFactorMethod.RECOVERY_CODE
              ? t("auth.twoFactor.recoveryCode")
              : t("auth.twoFactor.code")}
          </Label>
          <Input
            ref={inputRef}
            id="two-factor-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            inputMode={method === ETwoFactorMethod.RECOVERY_CODE ? "text" : "numeric"}
            placeholder={
              method === ETwoFactorMethod.RECOVERY_CODE ? "XXXXX-XXXXX" : "123456"
            }
            maxLength={method === ETwoFactorMethod.RECOVERY_CODE ? 20 : 6}
          />
        </div>

        {method === ETwoFactorMethod.EMAIL ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto self-start p-0"
            disabled={secondsLeft > 0 || sendEmail.isPending}
            onClick={() => void onSendEmail()}
          >
            {secondsLeft > 0
              ? t("auth.otp.resendIn", { seconds: secondsLeft })
              : emailSent
                ? t("auth.otp.resend")
                : t("auth.twoFactor.sendEmail")}
          </Button>
        ) : null}

        {challenge.rememberDeviceDays > 0 ? (
          <div className="flex items-center gap-2">
            <Checkbox
              id="two-factor-remember"
              checked={rememberDevice}
              onCheckedChange={(checked) => setRememberDevice(checked === true)}
            />
            <Label htmlFor="two-factor-remember" className="font-normal">
              {t("auth.twoFactor.rememberDevice", {
                days: challenge.rememberDeviceDays,
              })}
            </Label>
          </div>
        ) : null}

        {notice ? (
          <p className="text-xs text-muted-foreground" role="status">
            {notice}
          </p>
        ) : null}
        {isError ? (
          <p className="text-sm text-destructive" role="alert">
            {error instanceof Error ? error.message : t("auth.verifyOtp.failed")}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={isPending || code.trim().length < 6}
          className="w-full"
        >
          {isPending ? t("auth.verifyOtp.submitting") : t("auth.verifyOtp.submit")}
        </Button>
      </form>
    </SurfaceCard>
  );
}
