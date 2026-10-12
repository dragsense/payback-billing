import { EClientReceiptStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EClientReceiptStatus.DRAFT]: "outline",
  [EClientReceiptStatus.POSTED]: "success",
  [EClientReceiptStatus.CANCELLED]: "destructive",
} as const;

export function ClientReceiptStatusBadge({
  status,
}: {
  status: EClientReceiptStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`clientReceipts.statuses.${status}`)}
    </Badge>
  );
}
