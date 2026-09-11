import {
  EBillingStatus,
  type IBilling,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { FileText, Landmark, Mail, Wallet } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import {
  DataTable,
  ListPagination,
  RestoreRowButton,
  TrashToggle,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { BILLING_STATUS_KEYS, formatMoney, isBillingPayable } from "../format";

const selectClass =
  "flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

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
  const sendEmail = useOp(store, "sendBillingEmail");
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
  const statusFilter = typeof params.status === "string" ? params.status : "";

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
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          BILLING_STATUS_KEYS[row.original.status as EBillingStatus]
            ? t(BILLING_STATUS_KEYS[row.original.status as EBillingStatus])
            : row.original.status.replaceAll("_", " "),
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          formatMoney(
            Number(row.original.amount),
            row.original.billingCurrency,
            intlLocale,
          ),
      },
       {
        id: "amount",
        header: t("common.fields.amount"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          formatMoney(
            Number(row.original.amount),
            row.original.billingCurrency,
            intlLocale,
          ),
      },
      {
        id: "dueDate",
        header: t("billings.fields.dueDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.dueDate
            ? formatDate(row.original.dueDate)
            : t("common.status.dash"),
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
            {sendEmail.kind === "mutation" && sendEmail.allowed ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title={t("billings.actions.sendEmail")}
                aria-label={t("billings.actions.sendEmail")}
                disabled={sendEmail.isPending}
                onClick={() =>
                  void sendEmail.run({ id: row.original.id }).catch(() => {})
                }
              >
                <Mail className="size-4" />
              </Button>
            ) : null}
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
    [t, intlLocale, formatDate, toRoute, pay, sendEmail, sendIntegration, restore, showDeleted],
  );

  if (
    pay.kind !== "mutation" ||
    sendEmail.kind !== "mutation" ||
    sendIntegration.kind !== "mutation"
  ) {
    return null;
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          className={selectClass}
          value={statusFilter}
          onChange={(e) =>
            setParams({
              ...params,
              page: 1,
              status: e.target.value || undefined,
            })
          }
        >
          <option value="">{t("billings.allStatuses")}</option>
          {Object.values(EBillingStatus).map((status) => (
            <option key={status} value={status}>
              {t(BILLING_STATUS_KEYS[status])}
            </option>
          ))}
        </select>
        <TrashToggle params={params} setParams={setParams} />
        <Input
          className="w-48"
          placeholder={t("billings.searchPlaceholder")}
          defaultValue={typeof params.search === "string" ? params.search : ""}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            setParams({
              ...params,
              page: 1,
              search: (e.target as HTMLInputElement).value.trim() || undefined,
            });
          }}
        />
      </div>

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
