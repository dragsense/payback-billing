import { EPurchaseReturnStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EPurchaseReturnStatus.DRAFT]: "outline",
  [EPurchaseReturnStatus.POSTED]: "success",
  [EPurchaseReturnStatus.CANCELLED]: "destructive",
} as const;

export function PurchaseReturnStatusBadge({
  status,
}: {
  status: EPurchaseReturnStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`purchaseReturns.statuses.${status}`)}
    </Badge>
  );
}
