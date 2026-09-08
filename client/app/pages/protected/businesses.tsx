import { Button } from "~/components/ui/button";
import { businessesListOps } from "~/features/business";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Businesses" }];
}

export default function BusinessesPage() {
  const { t } = useI18n();
  const createOp = useOp(businessesListOps, "createBusiness");

  return (
    <Page
      title={t("businesses.title")}
      description={t("businesses.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("businesses.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={businessesListOps}>
        {({ components }) => components.listBusinesses}
      </OpsProvider>
    </Page>
  );
}
