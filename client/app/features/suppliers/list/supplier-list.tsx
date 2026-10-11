import { BookOpenText, Package, Pencil } from "lucide-react";
import {
  ESupplierStatus,
  ESupplierType,
  supplierListQuerySchema,
  type IPaginatedResponse,
  type ISupplier,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  RestoreRowButton,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { SUPPLIER_LEDGER_OP } from "~/features/payables/ops/bundles";
import { useMaybeOp, useOp, type QueryOpComponentProps } from "~/ops";

export function SupplierList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const editOp = useOp(store, "updateSupplier");
  const productsOp = useOp(store, "listSupplierProducts");
  // Present where the page listed the payables bundle; hidden without the grant.
  const ledgerOp = useMaybeOp(store, SUPPLIER_LEDGER_OP);
  const remove = useOp(store, "deleteSupplier");
  const restore = useOp(store, "restoreSupplier");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<ISupplier> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("suppliers.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ISupplier>[]>(
    () => [
      {
        accessorKey: "code",
        header: t("suppliers.fields.code"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "name",
        header: t("suppliers.fields.name"),
        meta: { className: "font-medium" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">{row.original.name}</p>
            <p className="truncate text-xs font-normal text-muted-foreground">
              {t(`suppliers.types.${row.original.type}`)}
            </p>
          </div>
        ),
      },
      {
        id: "contact",
        header: t("suppliers.fields.contact"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          [row.original.contactPerson, row.original.phone]
            .filter(Boolean)
            .join(" · ") || t("common.status.dash"),
      },
      {
        id: "taxId",
        header: t("suppliers.fields.taxId"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.ntn ?? row.original.cnic ?? t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === ESupplierStatus.ACTIVE
                ? "success"
                : "destructive"
            }
          >
            {t(`suppliers.statuses.${row.original.status}`)}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          showDeleted ? (
            <RestoreRowButton op={restore} id={row.original.id} />
          ) : (
            <div className="flex justify-end gap-2">
              {ledgerOp?.allowed && ledgerOp.kind === "query" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    ledgerOp.open(
                      { id: row.original.id, name: row.original.name },
                      { supplierId: row.original.id, from: "", to: "" },
                    )
                  }
                >
                  <BookOpenText className="size-3.5" />
                  {t("suppliers.ledgerAction")}
                </Button>
              ) : null}
              {productsOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    productsOp.kind === "query" &&
                    productsOp.open(row.original, {
                      supplierId: row.original.id,
                    })
                  }
                >
                  <Package className="size-3.5" />
                  {t("suppliers.productsAction")}
                </Button>
              ) : null}
              {editOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => editOp.open(row.original)}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={row.original.id} />
            </div>
          ),
      },
    ],
    [t, productsOp, ledgerOp, editOp, remove, restore, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={supplierListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "type", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("suppliers.searchPlaceholder"),
          },
          type: {
            label: t("suppliers.fields.type"),
            options: Object.values(ESupplierType).map((value) => ({
              value,
              label: t(`suppliers.types.${value}`),
            })),
          },
          status: {
            label: t("suppliers.fields.status"),
            options: Object.values(ESupplierStatus).map((value) => ({
              value,
              label: t(`suppliers.statuses.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listSuppliers" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("suppliers.empty")}
      />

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
