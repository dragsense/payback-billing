import { Button } from "~/components/ui/button";
import { supplierPaymentsListOps } from "~/features/supplier-payments";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Supplier payments" }];
}

export default function SupplierPaymentsPage() {
  const { t } = useI18n();
  const createOp = useOp(supplierPaymentsListOps, "createSupplierPayment");

  return (
    <Page
      title={t("supplierPayments.title")}
      description={t("supplierPayments.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("supplierPayments.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={supplierPaymentsListOps}>
        {({ components }) => components.listSupplierPayments}
      </OpsProvider>
    </Page>
  );
}
