import { EOpeningStockStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EOpeningStockStatus.DRAFT]: "outline",
  [EOpeningStockStatus.POSTED]: "success",
  [EOpeningStockStatus.CANCELLED]: "destructive",
} as const;

export function OpeningStockStatusBadge({
  status,
}: {
  status: EOpeningStockStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`openingStocks.statuses.${status}`)}
    </Badge>
  );
}
