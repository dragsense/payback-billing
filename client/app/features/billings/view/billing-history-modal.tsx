import { useEffect } from "react";
import type {
  IBillingHistory,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  HistoryTimeline,
  MODAL_LARGE_CLASS,
  Modal,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/**
 * One billing's status timeline (`getBillingHistory`), opened from a billing
 * row or the detail page. Same layout as `SubscriptionHistoryModal`.
 */
export function BillingHistoryModal({
  store,
  open,
  onClose,
  billingId,
}: {
  store: OpsStore;
  open: boolean;
  onClose: () => void;
  billingId: string | null;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const historyOp = useOp(store, "getBillingHistory");

  useEffect(() => {
    if (!open || !billingId || historyOp.kind !== "query") return;
    historyOp.setParams({ page: 1, limit: 50, billingId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, billingId]);

  if (!open || !billingId || historyOp.kind !== "query") return null;

  const page = historyOp.data as
    | IPaginatedResponse<IBillingHistory>
    | undefined;
  const rows = page?.data ?? [];

  return (
    <Modal
      open={open}
      title={t("billings.history.title")}
      description={t("billings.history.description")}
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={historyOp.isError ? t("billings.history.loadFailed") : null}
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          {t("billings.history.close")}
        </Button>
      }
    >
      <HistoryTimeline
        items={rows}
        isPending={historyOp.isPending}
        formatDate={formatDate}
        emptyText={t("billings.detail.noHistory")}
      />
    </Modal>
  );
}
