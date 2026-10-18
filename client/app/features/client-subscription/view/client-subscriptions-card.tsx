import { useEffect, useMemo, useState } from "react";
import { History, Plus } from "lucide-react";
import {
  ESubscriptionAssignmentStatus,
  type IClientSubscription,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  CardPanel,
  DataTable,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";
import { ClientSubscriptionHistoryModal } from "./client-subscription-history-modal";

/**
 * Every subscription a client holds, with its actions and history.
 *
 * Self-contained: give it a `clientId` and a store carrying this module's ops
 * and it fetches, renders, acts, and opens its own history. Pages that show a
 * client's subscriptions import this rather than rebuilding the UI.
 *
 * A client holds many subscriptions at once, so this is a table with per-row
 * actions — not the single-record card a business gets.
 */
export function ClientSubscriptionsCard({
  store,
  clientId,
  canEnd = true,
}: {
  store: OpsStore;
  clientId: string;
  /**
   * Whether suspend and cancel are offered. A client looking at their own
   * plans gets them only when the business has allowed it on their record.
   */
  canEnd?: boolean;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [allHistoryOpen, setAllHistoryOpen] = useState(false);

  const listOp = useOp(store, "listClientSubscriptionsForClient");
  const activate = useOp(store, "activateClientSubscription");
  const suspend = useOp(store, "suspendClientSubscription");
  const cancel = useOp(store, "cancelClientSubscription");

  useEffect(() => {
    if (!clientId || listOp.kind !== "query") return;
    listOp.setParams({ clientId, page: 1, limit: 50 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const columns = useMemo<TableColumnDef<IClientSubscription>[]>(
    () => [
      {
        id: "plan",
        header: t("clientSubscriptions.card.plan"),
        meta: { className: "font-medium" },
        cell: ({ row }) => (
          <>
            {row.original.clientSubscription?.title ?? t("common.status.dash")}
            {row.original.timezone ? (
              <span className="text-muted-foreground">
                {" · "}
                {row.original.timezone}
              </span>
            ) : null}
          </>
        ),
      },
      {
        id: "status",
        header: t("clientSubscriptions.card.status"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          t(`common.subscriptionStatus.${row.original.status}`),
      },
      {
        id: "accessUntil",
        header: t("clientSubscriptions.card.accessUntil"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.accessUntil
            ? formatDate(row.original.accessUntil)
            : t("common.status.dash"),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => (
          <div className="flex flex-wrap justify-end gap-2">
            {row.original.status !== ESubscriptionAssignmentStatus.ACTIVE &&
            activate.kind === "mutation" &&
            activate.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  activate.open({
                    clientId,
                    clientSubscriptionId: row.original.clientSubscriptionId,
                    accessUntil: row.original.accessUntil,
                  })
                }
              >
                {t("clientSubscriptions.card.assign")}
              </Button>
            ) : null}
            {row.original.status === ESubscriptionAssignmentStatus.ACTIVE &&
            activate.kind === "mutation" &&
            activate.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  activate.open({
                    clientId,
                    clientSubscriptionId: row.original.clientSubscriptionId,
                    replacesId: row.original.id,
                    accessUntil: row.original.accessUntil,
                  })
                }
              >
                {t("clientSubscriptions.card.changePlan")}
              </Button>
            ) : null}
            {canEnd &&
            row.original.status === ESubscriptionAssignmentStatus.ACTIVE &&
            suspend.kind === "mutation" &&
            suspend.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={suspend.isPending}
                onClick={() => suspend.run({ id: row.original.id })}
              >
                {t("clientSubscriptions.card.suspend")}
              </Button>
            ) : null}
            {canEnd &&
            row.original.status === ESubscriptionAssignmentStatus.ACTIVE &&
            cancel.kind === "mutation" &&
            cancel.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={cancel.isPending}
                onClick={() => cancel.run({ id: row.original.id })}
              >
                {t("clientSubscriptions.card.cancel")}
              </Button>
            ) : null}
            {/* Per-row timeline for this one subscription. */}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setHistoryFor(row.original.id)}
            >
              <History className="size-3.5" />
              {t("clientSubscriptions.card.viewHistory")}
            </Button>
          </div>
        ),
      },
    ],
    [t, formatDate, activate, suspend, cancel, clientId, canEnd],
  );

  if (listOp.kind !== "query") return null;

  const page = listOp.data as
    | IPaginatedResponse<IClientSubscription>
    | undefined;
  const subscriptions = page?.data ?? [];

  return (
    <section id="subscriptions" className="scroll-mt-20">
      <CardPanel
        title={t("clientSubscriptions.card.title")}
        description={t("clientSubscriptions.card.description")}
      >
        <DataTable
          columns={columns}
          items={subscriptions}
          isPending={listOp.isPending}
          error={
            listOp.isError ? t("clientSubscriptions.card.loadFailed") : null
          }
          emptyText={t("clientSubscriptions.card.empty")}
        />

        <div className="mt-4 flex flex-wrap gap-2">
          {activate.kind === "mutation" && activate.allowed ? (
            <Button
              type="button"
              size="sm"
              onClick={() => activate.open({ clientId })}
            >
              <Plus className="size-3.5" />
              {t("clientSubscriptions.card.assign")}
            </Button>
          ) : null}
          {/* Travels with the card, so history is available wherever it lands. */}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setAllHistoryOpen(true)}
          >
            <History className="size-3.5" />
            {t("clientSubscriptions.card.viewAllHistory")}
          </Button>
        </div>
      </CardPanel>

      <ClientSubscriptionHistoryModal
        store={store}
        open={allHistoryOpen}
        onClose={() => setAllHistoryOpen(false)}
        clientId={clientId}
      />
      <ClientSubscriptionHistoryModal
        store={store}
        open={historyFor !== null}
        onClose={() => setHistoryFor(null)}
        clientClientSubscriptionId={historyFor ?? undefined}
      />
    </section>
  );
}
