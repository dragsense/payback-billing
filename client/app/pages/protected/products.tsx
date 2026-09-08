import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { productsListOps } from "~/features/products";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

const selectClass =
  "flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

export function meta() {
  return [{ title: "Products" }];
}

export default function ProductsPage() {
  const { t } = useI18n();
  const createOp = useOp(productsListOps, "createProduct");
  const listOp = useOp(productsListOps, "listProducts");
  const params = listOp.kind === "query" ? listOp.params : {};
  const setParams =
    listOp.kind === "query" ? listOp.setParams : () => undefined;
  const statusFilter =
    params.isActive === true ? "active" : params.isActive === false ? "inactive" : "";
  const lowStockOnly = Boolean(params.lowStock);

  return (
    <Page
      title={t("products.title")}
      description={t("products.description")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={selectClass}
            value={statusFilter}
            onChange={(e) =>
              setParams({
                ...params,
                page: 1,
                isActive:
                  e.target.value === "active"
                    ? true
                    : e.target.value === "inactive"
                      ? false
                      : undefined,
              })
            }
          >
            <option value="">{t("products.allStatuses")}</option>
            <option value="active">{t("common.status.active")}</option>
            <option value="inactive">{t("common.status.inactive")}</option>
          </select>
          <Button
            type="button"
            variant={lowStockOnly ? "default" : "outline"}
            size="sm"
            onClick={() =>
              setParams({
                ...params,
                page: 1,
                lowStock: lowStockOnly ? undefined : true,
              })
            }
          >
            {t("products.lowStockOnly")}
          </Button>
          <Input
            className="w-48"
            placeholder={t("products.searchPlaceholder")}
            defaultValue={typeof params.search === "string" ? params.search : ""}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              setParams({
                ...params,
                page: 1,
                search:
                  (e.target as HTMLInputElement).value.trim() || undefined,
              });
            }}
          />
          {createOp.allowed ? (
            <Button type="button" onClick={() => createOp.open()}>
              {t("products.new")}
            </Button>
          ) : null}
        </div>
      }
    >
      <OpsProvider store={productsListOps}>
        {({ components }) => components.listProducts}
      </OpsProvider>
    </Page>
  );
}
