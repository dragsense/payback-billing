import { Button } from "~/components/ui/button";
import { productsListOps } from "~/features/products";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Products" }];
}

export default function ProductsPage() {
  const { t } = useI18n();
  const createOp = useOp(productsListOps, "createProduct");

  return (
    <Page
      title={t("products.title")}
      description={t("products.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("products.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={productsListOps}>
        {({ components }) => components.listProducts}
      </OpsProvider>
    </Page>
  );
}
