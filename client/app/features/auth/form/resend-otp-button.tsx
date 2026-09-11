import { useEffect, useState } from "react";
import type { IOtpChallenge } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";
import { saveOtpChallenge, type OtpChallengeState } from "../session";

/** Server refuses resends faster than this (`OtpService.resendChallenge`). */
const COOLDOWN_SECONDS = 30;

/**
 * "Resend code" for the OTP pages — runs the page's `resendOtp` op, stores
 * the new challenge and hands it back so the form submits against it.
 */
export function ResendOtpButton({
  store,
  challenge,
  onResent,
}: {
  store: OpsStore;
  challenge: OtpChallengeState;
  onResent: (next: OtpChallengeState) => void;
}) {
  const { t } = useI18n();
  const resend = useOp(store, "resendOtp");
  const [secondsLeft, setSecondsLeft] = useState(COOLDOWN_SECONDS);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  if (resend.kind !== "mutation") return null;

  const onClick = async () => {
    setNotice(null);
    try {
      const next = (await resend.run({
        challengeId: challenge.challengeId,
      })) as IOtpChallenge;
      onResent(saveOtpChallenge(next, challenge.email));
      setSecondsLeft(COOLDOWN_SECONDS);
      setNotice(t("auth.otp.resent"));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("auth.otp.resendFailed"));
    }
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <Button
        type="button"
        variant="link"
        size="sm"
        disabled={secondsLeft > 0 || resend.isPending}
        onClick={() => void onClick()}
      >
        {secondsLeft > 0
          ? t("auth.otp.resendIn", { seconds: secondsLeft })
          : t("auth.otp.resend")}
      </Button>
      {notice ? (
        <p className="text-xs text-muted-foreground" role="status">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
