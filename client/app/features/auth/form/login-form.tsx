import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { TLoginData } from "@payback-billing/contracts";
import { SurfaceCard } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { DEFAULT_HOME, PUBLIC_ROUTES } from "~/config";
import type { MutationOpComponentProps } from "~/ops";

/** loginPageOps.login component. */
export function LoginForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const values: TLoginData = { email, password };
    await submit(values, undefined, {
      onSuccess: () => {
        void navigate(DEFAULT_HOME, { replace: true });
      },
    });
  }

  return (
    <SurfaceCard
      className="border-border/60 bg-card/90 shadow-sm backdrop-blur"
      title="Welcome back"
      description="Sign in with your email and password"
      contentClassName="space-y-4"
      footer={
        <p className="w-full text-center text-sm text-muted-foreground">
          <Link
            className="text-primary underline-offset-4 hover:underline"
            to={PUBLIC_ROUTES.EMAIL_LOGIN}
          >
            Sign in with email code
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
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {isError ? (
          <p className="text-sm text-destructive" role="alert">
            {error instanceof Error ? error.message : "Login failed"}
          </p>
        ) : null}
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </SurfaceCard>
  );
}
