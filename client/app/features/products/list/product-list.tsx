import { Pencil, PackagePlus } from "lucide-react";
import type { IPaginatedResponse, IProduct } from "@payback-billing/contracts";
import { ListPagination } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function ProductList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatCurrency } = useCurrencyFormat();
  const editOp = useOp(store, "updateProduct");
  const adjustOp = useOp(store, "adjustProductStock");

  if (editOp.kind !== "mutation" || adjustOp.kind !== "mutation") {
    return null;
  }

  const page = data as IPaginatedResponse<IProduct> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("products.loadFailed")
        : null;

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("products.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("products.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.name")}</TableHead>
                <TableHead>{t("products.fields.sku")}</TableHead>
                <TableHead>{t("products.fields.unitPrice")}</TableHead>
                <TableHead>{t("products.fields.quantityOnHand")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const lowStock =
                  row.reorderLevel != null &&
                  row.quantityOnHand <= row.reorderLevel;
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.sku ?? t("common.status.dash")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatCurrency(row.unitPrice)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <span
                        className={
                          lowStock ? "font-medium text-destructive" : undefined
                        }
                      >
                        {row.quantityOnHand}
                        {row.unit ? ` ${row.unit}` : ""}
                      </span>
                      {lowStock ? (
                        <Badge variant="destructive" className="ml-2">
                          {t("products.lowStock")}
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.isActive ? "success" : "outline"}>
                        {row.isActive
                          ? t("common.status.active")
                          : t("common.status.inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {adjustOp.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => adjustOp.open(row)}
                          >
                            <PackagePlus className="size-3.5" />
                            {t("products.adjustStock.action")}
                          </Button>
                        ) : null}
                        {editOp.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => editOp.open(row)}
                          >
                            <Pencil className="size-3.5" />
                            {t("common.actions.edit")}
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {page ? (
        <ListPagination
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({
              ...params,
              page: Math.max(1, Number(params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            setParams({ ...params, page: Number(params.page ?? 1) + 1 })
          }
        />
      ) : null}
    </>
  );
}
