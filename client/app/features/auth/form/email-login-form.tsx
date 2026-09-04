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
          (res as IMessageResponse).message ??
            "If an account exists, a code was sent.",
        );
      },
    });
  }

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title="Email login"
      description="We will email a one-time code"
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.LOGIN}
          >
            Password login
          </Link>
        </p>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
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
            {error instanceof Error ? error.message : "Request failed"}
          </p>
        ) : null}
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Sending…" : "Send code"}
        </Button>
      </form>
    </SurfaceCard>
  );
}
