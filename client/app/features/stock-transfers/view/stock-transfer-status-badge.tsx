import { EStockTransferStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EStockTransferStatus.DRAFT]: "outline",
  [EStockTransferStatus.IN_TRANSIT]: "secondary",
  [EStockTransferStatus.RECEIVED]: "success",
  [EStockTransferStatus.CANCELLED]: "destructive",
} as const;

export function StockTransferStatusBadge({
  status,
}: {
  status: EStockTransferStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`stockTransfers.statuses.${status}`)}
    </Badge>
  );
}
