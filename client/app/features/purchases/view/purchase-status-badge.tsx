import { EPurchaseStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [EPurchaseStatus.DRAFT]: "outline",
  [EPurchaseStatus.POSTED]: "success",
  [EPurchaseStatus.CANCELLED]: "destructive",
} as const;

export function PurchaseStatusBadge({ status }: { status: EPurchaseStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>{t(`purchases.statuses.${status}`)}</Badge>
  );
}
