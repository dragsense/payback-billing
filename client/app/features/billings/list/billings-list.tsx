import {
  EBillingStatus,
  billingListQuerySchema,
  type IBilling,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { FileText, Landmark, Wallet } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { ListFilters } from "~/components/form-ui";
import {
  DataTable,
  ListPagination,
  RestoreRowButton,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";
import {
  BILLING_STATUS_KEYS,
  BILLING_STATUS_VARIANTS,
  formatMoney,
  isBillingOverdue,
  isBillingPayable,
} from "../format";

export function BillingsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  const toRoute = useLevelRoute();
  const pay = useOp(store, "payBilling");
  const sendIntegration = useOp(store, "sendBillingIntegration");
  const restore = useOp(store, "restoreBilling");
  const showDeleted = params.deleted === true;
  const page = data as IPaginatedResponse<IBilling> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("billings.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IBilling>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("common.fields.title"),
        meta: { className: "font-medium" },
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => {
          const status = row.original.status as EBillingStatus;
          return (
            <Badge variant={BILLING_STATUS_VARIANTS[status] ?? "secondary"}>
              {BILLING_STATUS_KEYS[status]
                ? t(BILLING_STATUS_KEYS[status])
                : row.original.status.replaceAll("_", " ")}
            </Badge>
          );
        },
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        meta: { className: "text-muted-foreground" },
        // Before taxes — the line items' subtotal. A billing without line
        // items only has its stored amount.
        cell: ({ row }) =>
          formatMoney(
            row.original.totals?.subtotal ?? Number(row.original.amount),
            row.original.billingCurrency,
            intlLocale,
          ),
      },
      {
        id: "taxRate",
        header: t("billings.fields.taxRate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => `${Number(row.original.taxRate ?? 0)}%`,
      },
      {
        id: "bedTax",
        header: t("billings.fields.bedTax"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => `${Number(row.original.bedTax ?? 0)}%`,
      },
      {
        id: "total",
        header: t("billings.fields.totalAmount"),
        meta: { className: "font-medium" },
        cell: ({ row }) =>
          formatMoney(
            row.original.totals?.grandTotal ?? Number(row.original.amount),
            row.original.billingCurrency,
            intlLocale,
          ),
      },
      {
        id: "due",
        header: t("billings.fields.dueAmount"),
        cell: ({ row }) => {
          const payable =
            row.original.totals?.grandTotal ?? Number(row.original.amount);
          const due = Math.max(
            0,
            Math.round((payable - (Number(row.original.paidAmount) || 0)) * 100) /
              100,
          );
          return (
            <span className={due > 0 ? "font-medium" : "text-muted-foreground"}>
              {formatMoney(due, row.original.billingCurrency, intlLocale)}
            </span>
          );
        },
      },
      {
        id: "dueDate",
        header: t("billings.fields.dueDate"),
        cell: ({ row }) => {
          if (!row.original.dueDate) {
            return (
              <span className="text-muted-foreground">
                {t("common.status.dash")}
              </span>
            );
          }
          const overdue = isBillingOverdue(
            row.original.dueDate,
            row.original.status as EBillingStatus,
          );
          return (
            <span
              className={
                overdue ? "font-medium text-destructive" : "text-muted-foreground"
              }
            >
              {formatDate(row.original.dueDate)}
            </span>
          );
        },
      },
      {
        id: "issuedAt",
        header: t("billings.fields.issuedAt"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.issueDate
            ? formatDate(row.original.issueDate)
            : t("common.status.dash"),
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
            <Button type="button" variant="outline" size="sm" asChild>
              <Link
                to={toRoute(APP_ROUTES.BILLING_DETAIL).replace(
                  ":id",
                  row.original.id,
                )}
              >
                {t("billings.actions.details")}
              </Link>
            </Button>
            {pay.allowed &&
            isBillingPayable(row.original.status as EBillingStatus) ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => pay.open(row.original)}
              >
                <Wallet className="size-3.5" />
                {t("billings.actions.pay")}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title={t("billings.actions.invoice")}
              aria-label={t("billings.actions.invoice")}
              asChild
            >
              <a
                href={`${API_BASE_URL}/billings/${row.original.id}/invoice`}
                target="_blank"
                rel="noreferrer"
              >
                <FileText className="size-4" />
              </a>
            </Button>
            {sendIntegration.allowed ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title={t("billings.actions.sendToTaxAuthority")}
                aria-label={t("billings.actions.sendToTaxAuthority")}
                onClick={() => sendIntegration.open(row.original)}
              >
                <Landmark className="size-4" />
              </Button>
            ) : null}
          </div>
          ),
      },
    ],
    [t, intlLocale, formatDate, toRoute, pay, sendIntegration, restore, showDeleted],
  );

  if (pay.kind !== "mutation" || sendIntegration.kind !== "mutation") {
    return null;
  }

  return (
    <>
      <ListFilters
        schema={billingListQuerySchema}
        params={params}
        setParams={setParams}
        names={[
          "search",
          "status",
          "type",
          "billingCurrency",
          "amountMin",
          "amountMax",
          "issueDate",
          "dueDate",
        ]}
        groups={[["amountMin", "amountMax"]]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("billings.searchPlaceholder"),
          },
          status: {
            label: t("common.fields.status"),
            placeholder: t("billings.allStatuses"),
            options: Object.values(EBillingStatus).map((status) => ({
              label: t(BILLING_STATUS_KEYS[status]),
              value: status,
            })),
          },
          type: { label: t("common.fields.type") },
          billingCurrency: { label: t("common.fields.currency") },
          amountMin: { label: t("billings.filters.amountMin") },
          amountMax: { label: t("billings.filters.amountMax") },
          issueDate: { label: t("billings.fields.issuedAt") },
          dueDate: { label: t("common.fields.dueDate") },
        }}
      />

      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("billings.empty")}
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
            setParams({
              ...params,
              page: Number(params.page ?? 1) + 1,
            })
          }
        />
      ) : null}
    </>
  );
}
