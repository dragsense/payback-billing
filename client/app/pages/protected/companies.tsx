import { useSearchParams } from "react-router";
import { companiesListOps } from "~/features/company";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Companies" }];
}

export default function CompaniesPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;
  const { t } = useI18n();

  return (
    <Page title={t("companies.title")} description={t("companies.description")}>
      <OpsProvider
        store={companiesListOps}
        initialParams={{ listCompaniesPage: { search, page: 1 } }}
      >
        {({ components }) => components.listCompaniesPage}
      </OpsProvider>
    </Page>
  );
}
