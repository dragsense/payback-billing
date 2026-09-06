import {
  EBillingStatus,
  type IClientDashboardStats,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import type { TranslationKey } from "~/locales";
import type { QueryOpComponentProps } from "~/ops";

const BILLING_STATUS_KEYS: Record<EBillingStatus, TranslationKey> = {
  [EBillingStatus.PENDING]: "billings.status.pending",
  [EBillingStatus.PAID]: "billings.status.paid",
  [EBillingStatus.PARTIALLY_PAID]: "billings.status.partiallyPaid",
  [EBillingStatus.OVERDUE]: "billings.status.overdue",
  [EBillingStatus.CANCELLED]: "billings.status.cancelled",
  [EBillingStatus.REFUNDED]: "billings.status.refunded",
  [EBillingStatus.FAILED]: "billings.status.failed",
};

function formatMoney(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function ClientDashboardView({
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const stats = data as IClientDashboardStats | undefined;
  const subscription = stats?.subscription ?? null;
  const invoices = stats?.recentInvoices ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  return (
    <Page
      title={t("dashboard.client.title")}
      description={t("dashboard.client.description")}
    >
      {isPending && !stats ? (
        <p className="text-sm text-muted-foreground">
          {t("dashboard.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !subscription ? (
        <CardPanel>
          <p className="text-sm text-muted-foreground">
            {t("dashboard.client.noSubscription")}
          </p>
        </CardPanel>
      ) : null}

      {subscription ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border bg-gradient-to-br from-teal-500/15 to-transparent p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">
              {t("dashboard.client.kpis.plan")}
            </p>
            <p className="mt-1 font-heading text-xl font-semibold tracking-tight">
              {subscription.planTitle}
            </p>
          </div>
          <div className="rounded-xl border bg-gradient-to-br from-sky-500/15 to-transparent p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">
              {t("dashboard.client.kpis.status")}
            </p>
            <p className="mt-1 font-heading text-xl font-semibold tracking-tight">
              {subscription.isTrialActive
                ? t("dashboard.client.trialBadge")
                : subscription.isActive
                  ? t("common.status.active")
                  : t("common.status.inactive")}
            </p>
          </div>
          <div className="rounded-xl border bg-gradient-to-br from-violet-500/15 to-transparent p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">
              {t("dashboard.client.kpis.accessUntil")}
            </p>
            <p className="mt-1 font-heading text-xl font-semibold tracking-tight">
              {subscription.accessUntil
                ? new Date(subscription.accessUntil).toLocaleDateString(
                    intlLocale,
                  )
                : t("common.status.none")}
            </p>
          </div>
          <div className="rounded-xl border bg-gradient-to-br from-rose-500/15 to-transparent p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">
              {t("dashboard.client.kpis.outstandingBalance")}
            </p>
            <p className="mt-1 font-heading text-xl font-semibold tracking-tight">
              {formatMoney(stats?.outstandingBalance ?? 0, intlLocale)}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6">
        <CardPanel title={t("dashboard.client.sections.recentInvoices")}>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.client.empty.invoices")}
            </p>
          ) : (
            <div className="space-y-2">
              {invoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm"
                >
                  <span className="truncate font-medium">
                    {invoice.title}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {formatMoney(invoice.amount, intlLocale)} ·{" "}
                    {BILLING_STATUS_KEYS[invoice.status as EBillingStatus]
                      ? t(BILLING_STATUS_KEYS[invoice.status as EBillingStatus])
                      : invoice.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardPanel>
      </div>
    </Page>
  );
}
