import { EStockAdjustmentStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EStockAdjustmentStatus.DRAFT]: "outline",
  [EStockAdjustmentStatus.PENDING_APPROVAL]: "secondary",
  [EStockAdjustmentStatus.POSTED]: "success",
  [EStockAdjustmentStatus.CANCELLED]: "destructive",
} as const;

export function StockAdjustmentStatusBadge({
  status,
}: {
  status: EStockAdjustmentStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`stockAdjustments.statuses.${status}`)}
    </Badge>
  );
}
