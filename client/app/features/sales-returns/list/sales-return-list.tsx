import { Banknote, Eye, Split } from "lucide-react";
import {
  EBillingStatus,
  billingListQuerySchema,
  type IBilling,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useEffect, useMemo } from "react";
import { Link } from "react-router";
import {
  DataTable,
  ListPagination,
  Money,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config";
import {
  clientName,
  useClientOptions,
} from "~/features/sales-documents/hooks/use-client-options";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { creditLeft } from "../form/apply-credit-modal";

/** The filters a return list uses, from the billing list's own. */
const filterSchema = billingListQuerySchema.pick({
  search: true,
  companyId: true,
  issueDate: true,
});

/**
 * The credit notes: what came back, how much of each credit has been set
 * against an invoice, and what the client still holds. Each opens as the
 * billing it is.
 */
export function SalesReturnList({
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
  const toRoute = useLevelRoute();
  const clients = useClientOptions(store);
  const applyOp = useOp(store, "applySalesReturnCredit");
  const refundOp = useOp(store, "refundSalesReturnCredit");

  // The client filter's choices.
  useEffect(() => {
    clients.search("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page = data as IPaginatedResponse<IBilling> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("salesReturns.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IBilling>[]>(
    () => [
      {
        id: "number",
        header: t("salesDocuments.number"),
        meta: { className: "font-medium" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">
              {row.original.invoiceRef ?? t("common.status.dash")}
            </p>
            <p className="truncate text-xs font-normal text-muted-foreground">
              {row.original.title}
            </p>
          </div>
        ),
      },
      {
        id: "issueDate",
        header: t("salesReturns.fields.date"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.issueDate),
      },
      {
        id: "client",
        header: t("salesDocuments.client"),
        cell: ({ row }) =>
          row.original.company
            ? clientName(row.original.company)
            : t("common.status.dash"),
      },
      {
        id: "amount",
        header: t("salesReturns.fields.credit"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money
            value={row.original.amount}
            currency={row.original.billingCurrency}
          />
        ),
      },
      {
        id: "applied",
        header: t("salesReturns.fields.applied"),
        meta: { align: "right", className: "tabular-nums text-muted-foreground" },
        cell: ({ row }) =>
          (row.original.creditAppliedAmount ?? 0) > 0 ? (
            <Money
              value={row.original.creditAppliedAmount ?? 0}
              currency={row.original.billingCurrency}
            />
          ) : (
            t("common.status.dash")
          ),
      },
      {
        id: "left",
        header: t("salesReturns.fields.left"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) =>
          row.original.status === EBillingStatus.CANCELLED ? (
            <Badge variant="destructive">
              {t("salesReturns.cancelled")}
            </Badge>
          ) : (
            <Money
              value={creditLeft(row.original)}
              currency={row.original.billingCurrency}
            />
          ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const note = row.original;
          const standing = note.status !== EBillingStatus.CANCELLED;
          // A note's credit sits against one invoice.
          const canApply =
            standing &&
            creditLeft(note) > 0 &&
            !((note.creditAppliedAmount ?? 0) > 0);
          return (
            <div className="flex justify-end gap-2">
              <Button asChild variant="outline" size="sm">
                <Link
                  to={toRoute(APP_ROUTES.BILLING_DETAIL).replace(":id", note.id)}
                >
                  <Eye className="size-3.5" />
                  {t("common.actions.view")}
                </Link>
              </Button>
              {standing && creditLeft(note) > 0 && refundOp.allowed ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => refundOp.open(note)}
                >
                  <Banknote className="size-3.5" />
                  {t("salesReturns.refund.action")}
                </Button>
              ) : null}
              {canApply && applyOp.allowed ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => applyOp.open(note)}
                >
                  <Split className="size-3.5" />
                  {t("salesReturns.apply.action")}
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, toRoute, applyOp, refundOp],
  );

  return (
    <>
      <ListFilters
        schema={filterSchema}
        params={params}
        setParams={setParams}
        names={["search", "companyId", "issueDate"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("salesDocuments.searchPlaceholder"),
          },
          companyId: {
            type: "combobox",
            label: t("salesDocuments.client"),
            options: clients.options,
            onSearch: clients.search,
          },
          issueDate: { label: t("salesReturns.fields.date") },
        }}
      />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("salesReturns.empty")}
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
