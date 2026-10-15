import {
  BASE_CURRENCY,
  inputTaxRecordListQuerySchema,
  type IInputTaxRecord,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  ListPagination,
  ListStats,
  Money,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Switch } from "~/components/ui/switch";
import { useDateFormat } from "~/features/settings";
import { useSupplierOptions } from "~/features/suppliers";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

/**
 * The input tax register — one line per posted purchase invoice. The lines
 * themselves come from the invoices; here each is marked as claimed and
 * matched with the configured tax authority.
 */
export function InputTaxList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const { suppliers, search: searchSuppliers } = useSupplierOptions(store);
  const update = useOp(store, "updateInputTaxRecord");

  const page = data as IPaginatedResponse<IInputTaxRecord> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("inputTax.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IInputTaxRecord>[]>(() => {
    const mark = (
      row: IInputTaxRecord,
      key: "isClaimed" | "isMatchedWithTaxAuthority",
      label: string,
    ) => (
      <Switch
        aria-label={label}
        checked={row[key]}
        // Without the grant the register is read-only.
        disabled={!update.allowed || update.isPending}
        onCheckedChange={(checked) =>
          update.kind === "mutation" &&
          void update.run({ id: row.id, [key]: checked }).catch(() => {})
        }
      />
    );
    return [
      {
        accessorKey: "taxPeriod",
        header: t("inputTax.fields.taxPeriod"),
        meta: { className: "text-muted-foreground tabular-nums" },
      },
      {
        id: "supplier",
        header: t("inputTax.fields.supplier"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium">
              {row.original.supplier?.name ?? t("common.status.dash")}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {[row.original.supplierNtn, row.original.supplierStrn]
                .filter(Boolean)
                .join(" / ") || t("inputTax.noRegistration")}
            </p>
          </div>
        ),
      },
      {
        id: "invoice",
        header: t("inputTax.fields.supplierInvoice"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">
              {row.original.supplierInvoiceNo ?? t("common.status.dash")}
            </p>
            {row.original.supplierInvoiceDate ? (
              <p className="truncate text-xs">
                {formatDate(row.original.supplierInvoiceDate)}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "value",
        header: t("inputTax.fields.value"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => <Money value={row.original.value} currency={BASE_CURRENCY} />,
      },
      {
        id: "salesTax",
        header: t("inputTax.fields.salesTax"),
        meta: { align: "right", className: "tabular-nums font-medium" },
        cell: ({ row }) => (
          <Money value={row.original.salesTaxAmount} currency={BASE_CURRENCY} />
        ),
      },
      {
        id: "furtherTax",
        header: t("inputTax.fields.furtherTax"),
        meta: { align: "right", className: "tabular-nums text-muted-foreground" },
        cell: ({ row }) =>
          row.original.furtherTaxAmount > 0 ? (
            <Money value={row.original.furtherTaxAmount} currency={BASE_CURRENCY} />
          ) : (
            t("common.status.dash")
          ),
      },
      {
        id: "claimed",
        header: t("inputTax.fields.claimed"),
        cell: ({ row }) =>
          mark(row.original, "isClaimed", t("inputTax.fields.claimed")),
      },
      {
        id: "matched",
        header: t("inputTax.fields.matchedWithTaxAuthority"),
        cell: ({ row }) =>
          mark(
            row.original,
            "isMatchedWithTaxAuthority",
            t("inputTax.fields.matchedWithTaxAuthority"),
          ),
      },
    ];
  }, [t, formatDate, update]);

  return (
    <>
      <ListFilters
        schema={inputTaxRecordListQuerySchema}
        params={params}
        setParams={setParams}
        names={[
          "search",
          "taxPeriod",
          "supplierId",
          "isClaimed",
          "isMatchedWithTaxAuthority",
        ]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("inputTax.searchPlaceholder"),
          },
          taxPeriod: { label: t("inputTax.fields.taxPeriod") },
          supplierId: {
            // The list may be longer than one page of options.
            onSearch: searchSuppliers,
            label: t("inputTax.fields.supplier"),
            options: suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          },
          isClaimed: { label: t("inputTax.filters.claimedOnly") },
          isMatchedWithTaxAuthority: {
            label: t("inputTax.filters.matchedOnly"),
          },
        }}
      />
      <ListStats store={store} name="listInputTaxRecords" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("inputTax.empty")}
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
