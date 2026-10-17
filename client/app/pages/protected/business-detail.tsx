import { useParams } from "react-router";
import type { IBusiness } from "@payback-billing/contracts";
import { businessDetailOps } from "~/features/business";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Business" }];
}

export default function BusinessDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getBusiness = useOp(businessDetailOps, "getBusiness");
  const business =
    getBusiness.kind === "query"
      ? (getBusiness.data as IBusiness | null | undefined)
      : undefined;

  const title = business?.name ?? t("businesses.detail.title");
  const description = business
    ? (business.domain ?? t("businesses.noDomain"))
    : undefined;

  return (
    <Page title={title} description={description}>
      <OpsProvider
        store={businessDetailOps}
        initialParams={{
          getBusiness: { id },
          // From the route, so the first fetch is already this business's
          // company — never the one cached from the previous page.
          getBusinessCompany: { businessId: id },
          listBusinessIntegrationsForBusiness: {
            businessId: id,
            page: 1,
            limit: 50,
          },
          // Empty until the section knows the owner — never the caller's keys.
          listApiKeys: { userId: "", page: 1, limit: 50 },
        }}
      >
        {({ components }) => components.getBusiness}
      </OpsProvider>
    </Page>
  );
}
