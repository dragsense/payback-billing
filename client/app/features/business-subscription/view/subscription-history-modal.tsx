import { useEffect } from "react";
import type {
  IBusinessSubscriptionHistory,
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
 * The business's status timeline, opened from the subscription card.
 *
 * Scoped by `businessId` (every subscription the business has held) or by
 * `businessSubscriptionId` (one subscription), matching the op's params.
 */
export function SubscriptionHistoryModal({
  store,
  open,
  onClose,
  businessId,
  businessSubscriptionId,
}: {
  store: OpsStore;
  open: boolean;
  onClose: () => void;
  businessId?: string;
  businessSubscriptionId?: string;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const historyOp = useOp(store, "listBusinessSubscriptionHistory");

  useEffect(() => {
    if (!open || historyOp.kind !== "query") return;
    historyOp.setParams({
      page: 1,
      limit: 50,
      businessId: businessId ?? "",
      businessSubscriptionId: businessSubscriptionId ?? "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, businessId, businessSubscriptionId]);

  if (!open || historyOp.kind !== "query") return null;

  const page = historyOp.data as
    | IPaginatedResponse<IBusinessSubscriptionHistory>
    | undefined;
  const rows = page?.data ?? [];

  return (
    <Modal
      open={open}
      title={t("businessSubscriptions.history.title")}
      description={t("businessSubscriptions.history.description")}
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={historyOp.isError ? t("businessSubscriptions.history.loadFailed") : null}
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          {t("businessSubscriptions.history.close")}
        </Button>
      }
    >
      <HistoryTimeline
        items={rows}
        isPending={historyOp.isPending}
        formatDate={formatDate}
        emptyText={t("businessSubscriptions.history.empty")}
      />
    </Modal>
  );
}
