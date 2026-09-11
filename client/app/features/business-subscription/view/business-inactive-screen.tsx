import { Building2, LogOut, Mail } from "lucide-react";
import {
  EPortalAccessReason,
  type IPortalAccessStatus,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useLogout } from "~/features/auth";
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
  const { logout, isLoading } = useLogout();
  const reason =
    status?.reason ?? EPortalAccessReason.SUBSCRIPTION_INACTIVE;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-xl space-y-4 rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-xl bg-amber-500/10">
            <Building2 className="size-6 text-amber-600" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold">
              {t("businessSubscriptions.inactive.title")}
            </h1>
            {status?.businessName ? (
              <p className="text-sm text-muted-foreground">{status.businessName}</p>
            ) : null}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{t(REASON_KEYS[reason])}</p>
        <div className="flex items-center justify-between gap-2 border-t pt-4">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <Mail className="size-3.5 shrink-0" />
            {t("businessSubscriptions.inactive.contact")}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={() => void logout()}
          >
            <LogOut className="size-3.5" />
            {t("businessSubscriptions.inactive.logout")}
          </Button>
        </div>
      </div>
    </div>
  );
}
