import { EPurchaseOrderStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EPurchaseOrderStatus.DRAFT]: "outline",
  [EPurchaseOrderStatus.APPROVED]: "default",
  [EPurchaseOrderStatus.PARTIALLY_RECEIVED]: "secondary",
  [EPurchaseOrderStatus.RECEIVED]: "success",
  [EPurchaseOrderStatus.CLOSED]: "secondary",
  [EPurchaseOrderStatus.CANCELLED]: "destructive",
} as const;

export function PurchaseOrderStatusBadge({
  status,
}: {
  status: EPurchaseOrderStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`purchaseOrders.statuses.${status}`)}
    </Badge>
  );
}
