import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { EUserLevels } from "@payback-billing/contracts";
import { AppLoader } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { APP_ROUTES, buildLevelRoute } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { authService } from "../api";
import { applyImpersonationSession } from "../ops/core";

/**
 * New-tab half of "open business" (old Payback's `/auth/impersonate`):
 * trades the link's short-lived token for a session on this host, then
 * lands on the admin dashboard.
 */
export function ImpersonateLanding() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [failed, setFailed] = useState(false);
  /** Token is single-shot — StrictMode's double effect must not re-send it. */
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = searchParams.get("token");
    if (!token) {
      setFailed(true);
      return;
    }

    authService
      .exchangeImpersonation({ token })
      .then((response) => {
        applyImpersonationSession(response);
        navigate(buildLevelRoute(EUserLevels.ADMIN, APP_ROUTES.DASHBOARD), {
          replace: true,
        });
      })
      .catch((error: unknown) => {
        console.error("[auth.impersonate]", error);
        setFailed(true);
      });
  }, [searchParams, navigate]);

  if (!failed) {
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
        <Button type="button" variant="outline" onClick={() => window.close()}>
          {t("auth.impersonate.close")}
        </Button>
      </div>
    </div>
  );
}
