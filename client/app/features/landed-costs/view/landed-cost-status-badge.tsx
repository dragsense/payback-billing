import { ELandedCostStatus } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const VARIANT = {
  [ELandedCostStatus.DRAFT]: "outline",
  [ELandedCostStatus.POSTED]: "success",
  [ELandedCostStatus.CANCELLED]: "destructive",
} as const;

export function LandedCostStatusBadge({
  status,
}: {
  status: ELandedCostStatus;
}) {
  const { t } = useI18n();
  return (
    <Badge variant={VARIANT[status]}>
      {t(`landedCosts.statuses.${status}`)}
    </Badge>
  );
}
