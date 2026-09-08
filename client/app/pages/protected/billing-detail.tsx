import { useParams } from "react-router";
import type { IBilling } from "@payback-billing/contracts";
import { billingDetailOps } from "~/features/billings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Billing" }];
}

export default function BillingDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getBilling = useOp(billingDetailOps, "getBilling");
  const billing =
    getBilling.kind === "query"
      ? (getBilling.data as IBilling | null | undefined)
      : undefined;

  const title = billing?.title ?? t("billings.detail.title");
  const description = billing
    ? (billing.description ?? t("billings.title"))
    : undefined;

  return (
    <Page title={title} description={description}>
      <OpsProvider
        store={billingDetailOps}
        initialParams={{
          getBilling: { id },
          getBillingHistory: { billingId: id, page: 1, limit: 20 },
        }}
      >
        {({ components }) => components.getBilling}
      </OpsProvider>
    </Page>
  );
}
