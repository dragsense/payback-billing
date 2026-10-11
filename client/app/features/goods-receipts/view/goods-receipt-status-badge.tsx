import { EGoodsReceiptStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EGoodsReceiptStatus.DRAFT]: "outline",
  [EGoodsReceiptStatus.POSTED]: "success",
  [EGoodsReceiptStatus.CANCELLED]: "destructive",
} as const;

export function GoodsReceiptStatusBadge({
  status,
}: {
  status: EGoodsReceiptStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`goodsReceipts.statuses.${status}`)}
    </Badge>
  );
}
