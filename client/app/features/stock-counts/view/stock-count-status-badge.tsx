import { EStockCountStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EStockCountStatus.DRAFT]: "outline",
  [EStockCountStatus.POSTED]: "success",
  [EStockCountStatus.CANCELLED]: "destructive",
} as const;

export function StockCountStatusBadge({
  status,
}: {
  status: EStockCountStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`stockCounts.statuses.${status}`)}
    </Badge>
  );
}
