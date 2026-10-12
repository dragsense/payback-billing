import { Tags } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { ImportBackupActions } from "~/features/data-imports";
import { ProductCategoriesModal } from "~/features/product-categories";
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
  const categoriesOp = useOp(productsListOps, "listProductCategories");
  const [showCategories, setShowCategories] = useState(false);

  return (
    <Page
      title={t("products.title")}
      description={t("products.description")}
      actions={
        <div className="flex flex-wrap gap-2">
          {createOp.allowed ? (
            <Button type="button" onClick={() => createOp.open()}>
              {t("products.new")}
            </Button>
          ) : null}
          {categoriesOp.allowed ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCategories(true)}
            >
              <Tags className="size-4" />
              {t("productCategories.title")}
            </Button>
          ) : null}
          <ImportBackupActions
            store={productsListOps}
            importOp="importProducts"
            backupOp="backupProducts"
          />
        </div>
      }
    >
      <OpsProvider store={productsListOps}>
        {({ components }) => (
          <>
            {components.listProducts}
            {/* Inside the provider: the dialog reads its rows through the ops. */}
            <ProductCategoriesModal
              store={productsListOps}
              open={showCategories}
              onClose={() => setShowCategories(false)}
            />
          </>
        )}
      </OpsProvider>
    </Page>
  );
}
