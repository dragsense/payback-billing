import { useEffect } from "react";
import type {
  IBilling,
  IBillingCollectedSummary,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { BillingsSection } from "./sections/billings-section";
import { CollectedSection } from "./sections/collected-section";
import { StaffDetailSidebar } from "./staff-detail-sidebar";
import type { StaffDetailRow } from "./types";

export function StaffDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const billingsOp = useOp(store, "listBillingsCollectedBy");
  const collectedOp = useOp(store, "getBillingsCollected");

  const staff = data as StaffDetailRow | null | undefined;

  useEffect(() => {
    if (staff?.userId && billingsOp.kind === "query") {
      billingsOp.setParams({ collectedByUserId: staff.userId, page: 1, limit: 10 });
    }
    if (staff?.userId && collectedOp.kind === "query") {
      collectedOp.setParams({ userId: staff.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff?.userId]);

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("staff.detail.loadFailed")
        : null;

  if (isPending && !staff) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("staff.detail.loading")}
      </p>
    );
  }

  if (errorMessage || !staff) {
    return (
      <p className="text-sm text-destructive">
        {errorMessage ?? t("staff.detail.notFound")}
      </p>
    );
  }

  const billingsPage =
    billingsOp.kind === "query"
      ? (billingsOp.data as IPaginatedResponse<IBilling> | undefined)
      : undefined;
  const billings = billingsPage?.data ?? [];

  const collectedSummary =
    collectedOp.kind === "query"
      ? (collectedOp.data as IBillingCollectedSummary | null | undefined)
      : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <StaffDetailSidebar staff={staff} />

      <div className="min-w-0 space-y-6">
        <CollectedSection
          summary={collectedSummary}
          isPending={collectedOp.kind === "query" ? collectedOp.isPending : false}
        />
        <BillingsSection billings={billings} />
      </div>
    </div>
  );
}
