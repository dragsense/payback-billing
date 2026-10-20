import { EPermissionAction, EResource, EUserLevels } from "@payback-billing/contracts";
import { Download } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import { hasPermission } from "~/lib/permissions";
import { cn } from "~/lib/utils";
import { billingDownloadUrls } from "../api";

/**
 * Downloads one recipient company's receivable-aging sheet (`.xlsx`) — a plain file
 * URL, not an op. Shown to staff and above who can read billings, as the
 * server allows; a client never gets it.
 */
export function ReceivableAgingButton({
  companyId,
  className,
}: {
  companyId: string | null | undefined;
  className?: string;
}) {
  const { t } = useI18n();
  const user = useSession()?.user;
  if (
    !companyId ||
    !user ||
    user.level > EUserLevels.STAFF ||
    !hasPermission(user, EResource.BILLINGS, [EPermissionAction.READ])
  ) {
    return null;
  }
  return (
    <Button
      type="button"
      variant="secondary"
      className={cn("w-full", className)}
      asChild
    >
      <a href={billingDownloadUrls.receivableAging(companyId)}>
        <Download className="size-4" />
        {t("billings.actions.exportReceivableAging")}
      </a>
    </Button>
  );
}
