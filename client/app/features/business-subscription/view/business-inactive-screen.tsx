import { LockKeyhole, LogOut, Mail, RefreshCw } from "lucide-react";
import {
  EPortalAccessReason,
  type IPortalAccessStatus,
} from "@payback-billing/contracts";
import { BrandLogo } from "~/components/layout-ui/brand-logo";
import { Button } from "~/components/ui/button";
import { useLogout } from "~/features/auth";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";

const REASON_KEYS: Record<EPortalAccessReason, TranslationKey> = {
  [EPortalAccessReason.BUSINESS_NOT_FOUND]:
    "businessSubscriptions.inactive.reasons.BUSINESS_NOT_FOUND",
  [EPortalAccessReason.TENANT_MISMATCH]:
    "businessSubscriptions.inactive.reasons.TENANT_MISMATCH",
  [EPortalAccessReason.OWNER_INACTIVE]:
    "businessSubscriptions.inactive.reasons.OWNER_INACTIVE",
  [EPortalAccessReason.SUBSCRIPTION_INACTIVE]:
    "businessSubscriptions.inactive.reasons.SUBSCRIPTION_INACTIVE",
  [EPortalAccessReason.PORTAL_ACCESS_DISABLED]:
    "businessSubscriptions.inactive.reasons.PORTAL_ACCESS_DISABLED",
};

/**
 * Shown instead of the app to admin / staff / client users whose business
 * portal is closed (Payback's `BusinessSubscriptionInactivePage`).
 */
export function BusinessInactiveScreen({
  status,
}: {
  status: IPortalAccessStatus | undefined;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const { logout, isLoading } = useLogout();
  const reason = status?.reason ?? EPortalAccessReason.SUBSCRIPTION_INACTIVE;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-primary/5"
      />

      <div className="relative w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex h-10 items-center justify-center">
          <BrandLogo width={40} height={40} className="h-10 w-auto object-contain" />
        </div>

        <div className="rounded-2xl bg-card p-8 shadow-lg ring-1 ring-foreground/5">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <LockKeyhole className="size-6" />
          </span>

          <h1 className="mt-5 font-heading text-2xl font-semibold tracking-tight">
            {/* The business itself is fine when only this person is switched
                off — saying it is "not active" would be wrong. */}
            {t(
              reason === EPortalAccessReason.PORTAL_ACCESS_DISABLED
                ? "businessSubscriptions.inactive.accessOffTitle"
                : "businessSubscriptions.inactive.title",
            )}
          </h1>
          {status?.businessName ? (
            <p className="mt-1 text-sm font-medium text-muted-foreground">
              {status.businessName}
            </p>
          ) : null}

          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {t(REASON_KEYS[reason])}
          </p>
          {status?.accessUntil ? (
            <p className="mt-3 inline-flex rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
              {t("businessSubscriptions.inactive.endedOn", {
                date: formatDate(status.accessUntil),
              })}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button
              type="button"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="size-3.5" />
              {t("businessSubscriptions.inactive.checkAgain")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              onClick={() => void logout()}
            >
              <LogOut className="size-3.5" />
              {t("businessSubscriptions.inactive.logout")}
            </Button>
          </div>
        </div>

        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Mail className="size-3.5 shrink-0" />
          {t("businessSubscriptions.inactive.contact")}
        </p>
      </div>
    </div>
  );
}
