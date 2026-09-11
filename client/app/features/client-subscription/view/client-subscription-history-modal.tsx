import { useEffect } from "react";
import type {
  IClientSubscriptionHistory,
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
 * The client's status timeline, opened from the subscriptions card.
 *
 * Scoped by `clientId` (every subscription the client holds) or by
 * `clientClientSubscriptionId` (one subscription), matching the op's params.
 */
export function ClientSubscriptionHistoryModal({
  store,
  open,
  onClose,
  clientId,
  clientClientSubscriptionId,
}: {
  store: OpsStore;
  open: boolean;
  onClose: () => void;
  clientId?: string;
  clientClientSubscriptionId?: string;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const historyOp = useOp(store, "listClientSubscriptionHistory");

  useEffect(() => {
    if (!open || historyOp.kind !== "query") return;
    historyOp.setParams({
      page: 1,
      limit: 50,
      clientId: clientId ?? "",
      clientClientSubscriptionId: clientClientSubscriptionId ?? "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clientId, clientClientSubscriptionId]);

  if (!open || historyOp.kind !== "query") return null;

  const page = historyOp.data as
    | IPaginatedResponse<IClientSubscriptionHistory>
    | undefined;
  const rows = page?.data ?? [];

  return (
    <Modal
      open={open}
      title={t("clientSubscriptions.history.title")}
      description={
        clientClientSubscriptionId
          ? t("clientSubscriptions.history.descriptionOne")
          : t("clientSubscriptions.history.description")
      }
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={
        historyOp.isError ? t("clientSubscriptions.history.loadFailed") : null
      }
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          {t("clientSubscriptions.history.close")}
        </Button>
      }
    >
      <HistoryTimeline
        items={rows}
        isPending={historyOp.isPending}
        formatDate={formatDate}
        emptyText={t("clientSubscriptions.history.empty")}
      />
    </Modal>
  );
}
