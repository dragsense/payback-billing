import { Button } from "~/components/ui/button";
import { suppliersListOps } from "~/features/suppliers";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Suppliers" }];
}

export default function SuppliersPage() {
  const { t } = useI18n();
  const createOp = useOp(suppliersListOps, "createSupplier");

  return (
    <Page
      title={t("suppliers.title")}
      description={t("suppliers.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("suppliers.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={suppliersListOps}>
        {({ components }) => components.listSuppliers}
      </OpsProvider>
    </Page>
  );
}
