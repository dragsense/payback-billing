import { useSearchParams } from "react-router";
import { EUserLevels } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useSession } from "~/features/auth";
import { clientSubscriptionPlansListOps } from "~/features/client-subscription-plan";
import { subscriptionsListOps } from "~/features/subscription";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Subscriptions" }];
}

/**
 * Platform owner manages the business plans; a business (admin/staff)
 * manages the plans it offers its own clients.
 */
export default function SubscriptionsPage() {
  const session = useSession();
  return session?.user.level === EUserLevels.PLATFORM_OWNER ? (
    <BusinessPlansPage />
  ) : (
    <ClientPlansPage />
  );
}

function BusinessPlansPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();
  const createOp = useOp(subscriptionsListOps, "createSubscription");

  return (
    <Page
      title={t("subscriptions.title")}
      description={t("subscriptions.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("subscriptions.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider
        store={subscriptionsListOps}
        initialParams={{ listSubscriptions: { search, page: 1 } }}
      >
        {({ components }) => components.listSubscriptions}
      </OpsProvider>
    </Page>
  );
}

function ClientPlansPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();
  const createOp = useOp(
    clientSubscriptionPlansListOps,
    "createClientSubscriptionPlan",
  );

  return (
    <Page
      title={t("clientSubscriptionPlans.title")}
      description={t("clientSubscriptionPlans.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("clientSubscriptionPlans.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider
        store={clientSubscriptionPlansListOps}
        initialParams={{ listClientSubscriptionPlans: { search, page: 1 } }}
      >
        {({ components }) => components.listClientSubscriptionPlans}
      </OpsProvider>
    </Page>
  );
}
