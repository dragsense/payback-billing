import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { AppLoader } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOps, type MutationOpComponentProps } from "~/ops";
import { DEFAULT_HOME } from "~/config";

/**
 * impersonatePageOps.exchangeImpersonation component — the new-tab half of
 * "open business" (old Payback's `/auth/impersonate`): trades the link's
 * short-lived token for a session on this host, then lands on the admin
 * dashboard.
 */
export function ImpersonateLanding({
  store,
  submit,
  isError,
  error,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  /** Why it failed — a missing token, or whatever the exchange threw. */
  const [failure, setFailure] = useState<string | null>(null);
  /** Token is single-shot — StrictMode's double effect must not re-send it. */
  const started = useRef(false);
  /**
   * OpsProvider registers its handles in an effect, after this component's
   * first one — until then `submit` is the "not mounted" placeholder, so the
   * exchange waits for the real handle.
   */
  const ready = Boolean(useOps(store).exchangeImpersonation);

  useEffect(() => {


    if (!ready || started.current) return;
    started.current = true;

    const token = searchParams.get("token");
    if (!token) {
      setFailure(t("auth.impersonate.missingToken"));
      return;
    }

    // The token is single-shot: drop it from the address bar so a reload or
    // a restored tab can never resend a stale one.
    window.history.replaceState(null, "", window.location.pathname);

    // The op applies the session and logs the error; this only routes.
    submit({ token }, undefined, {
      onSuccess: () => {
        void navigate(DEFAULT_HOME, { replace: true });
      },
    }).catch((err: unknown) =>
      setFailure(
        err instanceof Error && err.message
          ? err.message
          : t("auth.impersonate.failed"),
      ),
    );
  }, [ready, searchParams, navigate, submit, t]);

  // `failure` covers a missing token; the op's own error the exchange itself.
  const reason = failure ?? (isError ? error?.message : null) ?? null;

  if (!failure && !isError) {
    return <AppLoader message={t("auth.impersonate.loading")} />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-4 rounded-lg border bg-card p-6 text-center">
        <h1 className="text-xl font-semibold">
          {t("auth.impersonate.failedTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("auth.impersonate.failed")}
        </p>
        {reason ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {reason}
          </p>
        ) : null}
        <Button type="button" variant="outline" onClick={() => window.close()}>
          {t("auth.impersonate.close")}
        </Button>
      </div>
    </div>
  );
}
