import { OpsProvider } from "~/ops";
import { subscriptionsListOps } from "~/features/subscription";

export function meta() {
  return [{ title: "Subscriptions" }];
}

export default function SubscriptionsPage() {
  return (
    <OpsProvider store={subscriptionsListOps}>
      {({ components }) => components.listSubscriptions}
    </OpsProvider>
  );
}
