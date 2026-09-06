import { useSearchParams } from "react-router";
import { OpsProvider } from "~/ops";
import { subscriptionsListOps } from "~/features/subscription";

export function meta() {
  return [{ title: "Subscriptions" }];
}

export default function SubscriptionsPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;

  return (
    <OpsProvider
      store={subscriptionsListOps}
      initialParams={{ listSubscriptions: { search, page: 1 } }}
    >
      {({ components }) => components.listSubscriptions}
    </OpsProvider>
  );
}
