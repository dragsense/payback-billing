import { useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { subscriptionsListOps } from "~/features/subscription";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Subscriptions" }];
}

export default function SubscriptionsPage() {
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
