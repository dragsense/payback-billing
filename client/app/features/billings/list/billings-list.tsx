import {
  EBillingStatus,
  type IBilling,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import type { TranslationKey } from "~/locales";
import type { QueryOpComponentProps } from "~/ops";

function formatMoney(amount: number, currency: string | null | undefined, locale: string) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency || "USD"}`;
  }
}

const BILLING_STATUS_KEYS: Record<EBillingStatus, TranslationKey> = {
  [EBillingStatus.PENDING]: "billings.status.pending",
  [EBillingStatus.PAID]: "billings.status.paid",
  [EBillingStatus.PARTIALLY_PAID]: "billings.status.partiallyPaid",
  [EBillingStatus.OVERDUE]: "billings.status.overdue",
  [EBillingStatus.CANCELLED]: "billings.status.cancelled",
  [EBillingStatus.REFUNDED]: "billings.status.refunded",
  [EBillingStatus.FAILED]: "billings.status.failed",
};

const selectClass =
  "flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

export function BillingsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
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

  return (
    <Page
      title={t("billings.title")}
      description={t("billings.description")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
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
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("billings.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            title={row.title}
            actions={
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {BILLING_STATUS_KEYS[row.status as EBillingStatus]
                  ? t(BILLING_STATUS_KEYS[row.status as EBillingStatus])
                  : row.status.replaceAll("_", " ")}
              </span>
            }
          >
            <p className="text-sm text-muted-foreground">
              {formatMoney(Number(row.amount), row.billingCurrency, intlLocale)}
              {row.dueDate
                ? ` · ${t("billings.fields.dueDate")} ${new Date(row.dueDate).toLocaleDateString(intlLocale)}`
                : ""}
              {row.issueDate
                ? ` · ${t("billings.fields.issuedAt")} ${new Date(row.issueDate).toLocaleDateString(intlLocale)}`
                : ""}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("billings.empty")}</p>
        ) : null}
      </div>

      {page && page.lastPage > 1 ? (
        <div className="mt-4 flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={Number(params.page ?? 1) <= 1}
            onClick={() =>
              setParams({
                ...params,
                page: Math.max(1, Number(params.page ?? 1) - 1),
              })
            }
          >
            {t("common.actions.previous")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {t("common.pagination.page", {
              page: page.page,
              last: page.lastPage,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!page.hasNextPage}
            onClick={() =>
              setParams({
                ...params,
                page: Number(params.page ?? 1) + 1,
              })
            }
          >
            {t("common.actions.next")}
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
