import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { TVerifyOtpData } from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { DEFAULT_HOME, PUBLIC_ROUTES } from "~/config";
import type { MutationOpComponentProps } from "~/ops";
import { clearOtpChallenge, readOtpChallenge } from "../session";

/** verifyOtpPageOps.verifyOtp component. */
export function VerifyOtpForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const [challenge, setChallenge] = useState(() => readOtpChallenge());
  const [code, setCode] = useState("");

  useEffect(() => {
    const stored = readOtpChallenge();
    if (!stored) {
      void navigate(PUBLIC_ROUTES.EMAIL_LOGIN, { replace: true });
      return;
    }
    setChallenge(stored);
  }, [navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    const values: TVerifyOtpData = {
      challengeId: challenge.challengeId,
      code,
    };
    await submit(values, undefined, {
      onSuccess: () => {
        clearOtpChallenge();
        void navigate(DEFAULT_HOME, { replace: true });
      },
    });
  }

  if (!challenge) {
    return (
      <p className="text-center text-sm text-muted-foreground">Loading…</p>
    );
  }

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title="Enter code"
      description={
        <>
          Sent to {challenge.email}. Check{" "}
          <a
            className="text-primary underline-offset-4 hover:underline"
            href="/mailpit/"
            target="_blank"
            rel="noreferrer"
          >
            Mailpit
          </a>
          .
        </>
      }
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.EMAIL_LOGIN}
          >
            Resend
          </Link>
        </p>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">Code</Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </div>
        {isError ? (
          <p className="text-sm text-destructive" role="alert">
            {error instanceof Error ? error.message : "Verification failed"}
          </p>
        ) : null}
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Verifying…" : "Verify"}
        </Button>
      </form>
    </SurfaceCard>
  );
}
