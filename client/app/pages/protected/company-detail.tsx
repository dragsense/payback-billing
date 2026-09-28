import { useParams } from "react-router";
import type { ICompany } from "@payback-billing/contracts";
import { companyDetailOps } from "~/features/company/ops/detail";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Company" }];
}

export default function CompanyDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getCompany = useOp(companyDetailOps, "getCompany");
  const company =
    getCompany.kind === "query"
      ? (getCompany.data as ICompany | null | undefined)
      : undefined;

  return (
    <Page
      title={company?.companyName ?? t("companyInformation.detail.title")}
      description={company?.ntn ?? undefined}
    >
      <OpsProvider
        store={companyDetailOps}
        initialParams={{
          getCompany: { id },
          // Both scoped to this company, not to its owner.
          listBillings: { companyId: id, page: 1, limit: 30 },
          listBillingBackups: { companyId: id, page: 1, limit: 10 },
        }}
      >
        {({ components }) => components.getCompany}
      </OpsProvider>
    </Page>
  );
}
