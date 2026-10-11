import { FileSpreadsheet, Printer, ShoppingCart } from "lucide-react";
import { useEffect } from "react";
import {
  EInventoryReport,
  EInventoryReportColumnType,
  type IInventoryReport,
  type IInventoryReportColumn,
  type IInventoryReportInfo,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useProductOptions } from "~/features/products";
import { useDateFormat } from "~/features/settings";
import { useSupplierOptions } from "~/features/suppliers";
import { useWarehouseOptions } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { cn } from "~/lib/utils";
import { useMaybeOp, useOp, type QueryOpComponentProps } from "~/ops";
import {
  inventoryReportsService,
  salesReportsService,
  staffReportsService,
  type TReportsService,
} from "../api";

const text = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

/** Op params → the report's filters, for the export links. */
const reportQuery = (params: Record<string, unknown>) => ({
  from: text(params.from),
  to: text(params.to),
  warehouseId: text(params.warehouseId),
  supplierId: text(params.supplierId),
  productId: text(params.productId),
  days: text(params.days) ? Number(params.days) : undefined,
});

const isReport = (value: unknown): value is EInventoryReport =>
  Object.values(EInventoryReport).includes(value as EInventoryReport);

const T = EInventoryReportColumnType;

const isNumeric = (column: IInventoryReportColumn) =>
  column.type === T.NUMBER || column.type === T.QUANTITY || column.type === T.MONEY;

function isReportData(value: unknown): value is IInventoryReport {
  return Boolean(
    value && typeof value === "object" && "columns" in value && "rows" in value,
  );
}

/**
 * The reports page: pick a report, narrow it by whatever that report can be
 * narrowed by, read it as a table, and take it away as Excel or a printed
 * page. Every report is the same shape — columns and rows — so one table
 * shows them all.
 */
function ReportsView({
  data,
  isPending,
  isError,
  error,
  store,
  service,
}: QueryOpComponentProps & {
  /** Where this page's Excel and print links point. */
  service: TReportsService;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const { suppliers } = useSupplierOptions(store);
  const { warehouses } = useWarehouseOptions(store);
  const { products, search } = useProductOptions(store);
  const reportOp = useOp(store, "getReport");
  // Only the stock reports page has it.
  const reorderOp = useMaybeOp(store, "createReorderPurchaseOrders");

  const reports = (data as IInventoryReportInfo[] | undefined) ?? [];
  const params = reportOp.kind === "query" ? reportOp.params : {};
  const setParams =
    reportOp.kind === "query" ? reportOp.setParams : () => undefined;
  const chosen = isReport(params.report) ? params.report : null;
  const info = reports.find((report) => report.report === chosen) ?? null;

  // Open on the first report rather than an empty page.
  useEffect(() => {
    if (!chosen && reports[0]) setParams({ report: reports[0].report });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, reports[0]?.report]);

  const report =
    reportOp.kind === "query" &&
    isReportData(reportOp.data) &&
    reportOp.data.report === chosen
      ? reportOp.data
      : null;
  const loading = reportOp.kind === "query" && reportOp.isPending;
  const failed =
    reportOp.kind === "query" && reportOp.isError
      ? reportOp.error instanceof Error
        ? reportOp.error.message
        : t("inventoryReports.loadFailed")
      : null;

  const uses = (filter: IInventoryReportInfo["usesFilters"][number]) =>
    info?.usesFilters.includes(filter) ?? false;
  const param = (key: string) =>
    typeof params[key] === "string" ? (params[key] as string) : "";
  const set = (key: string, value: string) =>
    setParams({ ...params, [key]: value });

  /** A translated heading, or the server's English one for a column not listed. */
  const heading = (column: IInventoryReportColumn) => {
    const key = `inventoryReports.columns.${column.key}`;
    const text = t(key as TranslationKey);
    return text === key ? column.label : text;
  };
  const title = (key: EInventoryReport) =>
    t(`inventoryReports.reports.${key}` as TranslationKey);

  const cell = (
    column: IInventoryReportColumn,
    value: unknown,
    row: Record<string, unknown> | null,
  ) => {
    if (value === null || value === undefined || value === "") {
      return <span className="text-muted-foreground">{t("common.status.dash")}</span>;
    }
    if (column.type === T.MONEY) {
      const currency =
        (column.currencyKey && row
          ? (row[column.currencyKey] as string | undefined)
          : undefined) ?? report?.baseCurrency;
      return <Money value={Number(value)} currency={currency} />;
    }
    if (column.type === T.DATE) return formatDate(String(value));
    if (isNumeric(column)) {
      return Number(value).toLocaleString(undefined, { maximumFractionDigits: 4 });
    }
    return String(value);
  };

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : t("inventoryReports.loadFailed")}
      </p>
    );
  }
  if (isPending) {
    return <p className="text-sm text-muted-foreground">{t("common.status.loading")}</p>;
  }
  if (reports.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t("inventoryReports.none")}</p>
    );
  }

  const query = reportQuery(params);
  const canReorder =
    chosen === EInventoryReport.REORDER &&
    reorderOp?.allowed &&
    reorderOp.kind === "mutation" &&
    (report?.rows.length ?? 0) > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {reports.map((item) => (
          <Button
            key={item.report}
            type="button"
            size="sm"
            variant={item.report === chosen ? "default" : "outline"}
            // A report's filters are its own — they do not carry to the next.
            onClick={() => setParams({ report: item.report })}
          >
            {title(item.report)}
          </Button>
        ))}
      </div>

      {info ? (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border/70 p-4">
          {uses("dateRange") ? (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("common.fields.from")}
                </Label>
                <Input
                  type="date"
                  value={param("from")}
                  onChange={(e) => set("from", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("common.fields.to")}
                </Label>
                <Input
                  type="date"
                  value={param("to")}
                  onChange={(e) => set("to", e.target.value)}
                />
              </div>
            </>
          ) : null}
          {uses("days") ? (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("inventoryReports.filters.days")}
              </Label>
              <Input
                type="number"
                min="1"
                className="w-28"
                value={param("days")}
                placeholder="90"
                onChange={(e) => set("days", e.target.value)}
              />
            </div>
          ) : null}
          {uses("warehouseId") && warehouses.length > 1 ? (
            <div className="min-w-48 space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("inventoryReports.filters.warehouse")}
              </Label>
              <Combobox
                options={[
                  { value: "", label: t("inventoryReports.filters.all") },
                  ...warehouses.map((warehouse) => ({
                    value: warehouse.id,
                    label: warehouse.name,
                  })),
                ]}
                value={param("warehouseId")}
                onChange={(value) => set("warehouseId", value)}
              />
            </div>
          ) : null}
          {uses("supplierId") ? (
            <div className="min-w-48 space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("inventoryReports.filters.supplier")}
              </Label>
              <Combobox
                options={[
                  { value: "", label: t("inventoryReports.filters.all") },
                  ...suppliers.map((supplier) => ({
                    value: supplier.id,
                    label: supplier.name,
                  })),
                ]}
                value={param("supplierId")}
                onChange={(value) => set("supplierId", value)}
              />
            </div>
          ) : null}
          {uses("productId") ? (
            <div className="min-w-56 space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t("inventoryReports.filters.product")}
              </Label>
              <Combobox
                options={[
                  { value: "", label: t("inventoryReports.filters.all") },
                  ...products.map((product) => ({
                    value: product.id,
                    label: product.name,
                    description: product.sku ?? undefined,
                  })),
                ]}
                value={param("productId")}
                onChange={(value) => set("productId", value)}
                onSearchChange={search}
              />
            </div>
          ) : null}

          <div className="ms-auto flex flex-wrap gap-2">
            {canReorder && reorderOp?.kind === "mutation" ? (
              <Button
                type="button"
                size="sm"
                disabled={reorderOp.isPending}
                onClick={() =>
                  void reorderOp
                    .run({
                      productIds: (report?.rows ?? [])
                        .map((row) => row.productId)
                        .filter((id): id is string => typeof id === "string"),
                    })
                    .catch(() => {})
                }
              >
                <ShoppingCart className="size-3.5" />
                {t("inventoryReports.reorder.action")}
              </Button>
            ) : null}
            {chosen ? (
              <>
                <Button type="button" variant="outline" size="sm" asChild>
                  <a href={service.excelUrl(chosen, query)}>
                    <FileSpreadsheet className="size-3.5" />
                    {t("inventoryReports.export.excel")}
                  </a>
                </Button>
                <Button type="button" variant="outline" size="sm" asChild>
                  <a
                    href={service.printUrl(chosen, query)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Printer className="size-3.5" />
                    {t("inventoryReports.export.print")}
                  </a>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {failed ? <p className="text-sm text-destructive">{failed}</p> : null}

      {report ? (
        <>
          <p className="text-xs text-muted-foreground">
            {t("inventoryReports.asOf", {
              date: formatDate(report.generatedOn),
              currency: report.baseCurrency,
            })}
          </p>
          {report.rows.length ? (
            <div className="overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    {report.columns.map((column) => (
                      <th
                        key={column.key}
                        className={cn(
                          "px-3 py-2 font-medium whitespace-nowrap",
                          isNumeric(column) ? "text-end" : "text-start",
                        )}
                      >
                        {heading(column)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {report.rows.map((row, index) => (
                    <tr key={index}>
                      {report.columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            "px-3 py-2",
                            isNumeric(column) && "text-end tabular-nums",
                          )}
                        >
                          {cell(column, row[column.key], row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {report.totals ? (
                  <tfoot className="bg-muted/40 font-semibold">
                    <tr>
                      {report.columns.map((column, index) => (
                        <td
                          key={column.key}
                          className={cn(
                            "px-3 py-2",
                            isNumeric(column) && "text-end tabular-nums",
                          )}
                        >
                          {report.totals?.[column.key] !== undefined
                            ? // Only single-currency columns are totalled, so the
                              // first row's currency is every row's.
                              cell(
                                column,
                                report.totals[column.key],
                                report.rows[0] ?? null,
                              )
                            : index === 0
                              ? t("inventoryReports.total")
                              : null}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border/70 px-4 py-8 text-center text-sm text-muted-foreground">
              {t("inventoryReports.empty")}
            </p>
          )}
        </>
      ) : loading && chosen ? (
        <p className="text-sm text-muted-foreground">{t("common.status.loading")}</p>
      ) : null}
    </div>
  );
}

/** The purchasing and stock reports. */
export function InventoryReportsView(props: QueryOpComponentProps) {
  return <ReportsView {...props} service={inventoryReportsService} />;
}

/** The sales reports — the same page over the billings. */
export function SalesReportsView(props: QueryOpComponentProps) {
  return <ReportsView {...props} service={salesReportsService} />;
}

/** The staff and pay reports. */
export function StaffReportsView(props: QueryOpComponentProps) {
  return <ReportsView {...props} service={staffReportsService} />;
}
