import { ESupplierPaymentStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [ESupplierPaymentStatus.DRAFT]: "outline",
  [ESupplierPaymentStatus.POSTED]: "success",
  [ESupplierPaymentStatus.CANCELLED]: "destructive",
} as const;

export function SupplierPaymentStatusBadge({
  status,
}: {
  status: ESupplierPaymentStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`supplierPayments.statuses.${status}`)}
    </Badge>
  );
}
