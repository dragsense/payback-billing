import { useEffect, useState } from "react";
import { CreditCard, History } from "lucide-react";
import {
  ESubscriptionAssignmentStatus,
  type IBusinessSubscription,
} from "@payback-billing/contracts";
import { CardPanel, DetailStat } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";
import { SubscriptionHistoryModal } from "./subscription-history-modal";

/**
 * A business's current subscription, with its own actions and history.
 *
 * Self-contained: give it a `businessId` and a store carrying this module's
 * ops, and it fetches, renders, acts, and opens its own history. Pages that
 * show a business's subscription import this rather than rebuilding the UI —
 * the ops and the markup stay owned here.
 */
export function ActiveSubscriptionCard({
  store,
  businessId,
}: {
  store: OpsStore;
  businessId: string;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const [historyOpen, setHistoryOpen] = useState(false);

  const activeOp = useOp(store, "getBusinessSubscription");
  const activate = useOp(store, "activateBusinessSubscription");
  const suspend = useOp(store, "suspendBusinessSubscription");
  const cancel = useOp(store, "cancelBusinessSubscription");

  useEffect(() => {
    if (!businessId || activeOp.kind !== "query") return;
    activeOp.setParams({ businessId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  if (activeOp.kind !== "query") return null;

  const subscription = activeOp.data as IBusinessSubscription | null | undefined;
  const isActive = subscription?.status === ESubscriptionAssignmentStatus.ACTIVE;

  return (
    <section id="subscription" className="scroll-mt-20">
      <CardPanel
        title={t("businessSubscriptions.card.title")}
        // The body already says "no active subscription" — don't repeat it here.
        description={subscription?.subscription?.title ?? undefined}
      >
        {activeOp.isPending ? (
          <p className="text-sm text-muted-foreground">
            {t("common.status.loading")}
          </p>
        ) : activeOp.isError ? (
          <p className="text-sm text-destructive">
            {t("businessSubscriptions.card.loadFailed")}
          </p>
        ) : subscription ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <DetailStat
              label={t("businessSubscriptions.card.status")}
              value={t(`common.subscriptionStatus.${subscription.status}`)}
            />
            <DetailStat
              label={t("businessSubscriptions.card.plan")}
              value={
                subscription.subscription?.title ?? t("common.status.dash")
              }
              hint={subscription.selectedFrequency ?? undefined}
            />
            <DetailStat
              label={t("businessSubscriptions.card.accessUntil")}
              value={
                subscription.accessUntil
                  ? formatDate(subscription.accessUntil)
                  : t("common.status.dash")
              }
              hint={
                subscription.trialEndsAt
                  ? `${t("businessSubscriptions.card.trialEndsAt")}: ${formatDate(subscription.trialEndsAt)}`
                  : undefined
              }
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("businessSubscriptions.card.noActive")}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {!subscription && activate.kind === "mutation" && activate.allowed ? (
            <Button
              type="button"
              size="sm"
              onClick={() => activate.open({ businessId })}
            >
              <CreditCard className="size-3.5" />
              {t("businessSubscriptions.card.activate")}
            </Button>
          ) : null}

          {subscription && activate.kind === "mutation" && activate.allowed ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                activate.open({
                  businessId,
                  subscriptionId: subscription.subscriptionId,
                })
              }
            >
              {isActive
                ? t("businessSubscriptions.card.upgrade")
                : t("businessSubscriptions.card.reactivate")}
            </Button>
          ) : null}

          {isActive && subscription && suspend.kind === "mutation" && suspend.allowed ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => suspend.run({ id: subscription.id })}
            >
              {t("businessSubscriptions.card.suspend")}
            </Button>
          ) : null}

          {isActive && subscription && cancel.kind === "mutation" && cancel.allowed ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => cancel.run({ id: subscription.id })}
            >
              {t("businessSubscriptions.card.cancel")}
            </Button>
          ) : null}

          {/* Travels with the card, so history is available wherever it lands. */}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setHistoryOpen(true)}
          >
            <History className="size-3.5" />
            {t("businessSubscriptions.card.viewHistory")}
          </Button>
        </div>
      </CardPanel>

      <SubscriptionHistoryModal
        store={store}
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        businessId={businessId}
      />
    </section>
  );
}
