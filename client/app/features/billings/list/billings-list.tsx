import {
  EBillingStatus,
  type IBilling,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { Link } from "react-router";
import { ListPagination } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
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
  const page = data as IPaginatedResponse<IBilling> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("billings.loadFailed")
        : null;
  const statusFilter =
    typeof params.status === "string" ? params.status : "";

  if (pay.kind !== "mutation") return null;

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
        <Input
          className="w-48"
          placeholder={t("billings.searchPlaceholder")}
          defaultValue={
            typeof params.search === "string" ? params.search : ""
          }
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
      </div>

      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("billings.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("billings.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.title")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead>{t("common.fields.amount")}</TableHead>
                <TableHead>{t("billings.fields.dueDate")}</TableHead>
                <TableHead>{t("billings.fields.issuedAt")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {BILLING_STATUS_KEYS[row.status as EBillingStatus]
                      ? t(BILLING_STATUS_KEYS[row.status as EBillingStatus])
                      : row.status.replaceAll("_", " ")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMoney(Number(row.amount), row.billingCurrency, intlLocale)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.dueDate ? formatDate(row.dueDate) : t("common.status.dash")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.issueDate ? formatDate(row.issueDate) : t("common.status.dash")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" asChild>
                        <Link
                          to={toRoute(APP_ROUTES.BILLING_DETAIL).replace(
                            ":id",
                            row.id,
                          )}
                        >
                          {t("billings.actions.details")}
                        </Link>
                      </Button>
                      {pay.allowed && isBillingPayable(row.status as EBillingStatus) ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => pay.open(row)}
                        >
                          {t("billings.actions.pay")}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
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
