import {
  ESubscriptionBillingCurrency,
  type EBillingStatus,
  type IClientDashboardStats,
} from "@payback-billing/contracts";
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  History,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { ClientSubscriptionsCard } from "~/features/client-subscription";
import { CardPanel, EmptyState, StatSkeleton, Money } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import {
  BILLING_STATUS_KEYS,
  BILLING_STATUS_VARIANTS,
  formatMoney as formatBillingMoney,
} from "~/features/billings/format";
import { useCurrencyFormat, useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useMaybeOp, type QueryOpComponentProps } from "~/ops";

/** Tinted icon chips — this dashboard keeps them; the others use plain icons. */
const TONES = {
  blue: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
} as const;

export function ClientDashboardView({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const [plansOpen, setPlansOpen] = useState(false);
  const [pickedCurrency, setPickedCurrency] = useState<string | null>(null);
  // Only offered to clients who hold the read permission for their plans.
  const plansOp = useMaybeOp(store, "listClientSubscriptionsForClient");
  const { formatDate } = useDateFormat();
  const { symbol } = useCurrencyFormat();
  const stats = data as IClientDashboardStats | undefined;
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  if (!stats) {
    return (
      <>
        {errorMessage ? (
          <p className="text-sm text-destructive">{errorMessage}</p>
        ) : null}
        {isPending ? (
          <div aria-label={t("dashboard.loading")}>
            <StatSkeleton count={4} />
          </div>
        ) : null}
      </>
    );
  }

  const { subscription, recentInvoices: invoices } = stats;
  const renewals = stats.upcomingRenewals ?? [];
  // The balance is shown one currency at a time. It opens on the currency
  // with the largest balance; the picker lists every billing currency.
  const balances = stats.outstandingByCurrency ?? [];
  const balanceCurrency =
    pickedCurrency ??
    [...balances].sort((a, b) => b.amount - a.amount)[0]?.currency ??
    ESubscriptionBillingCurrency.USD;
  const balance =
    balances.find((row) => row.currency === balanceCurrency)?.amount ?? 0;
  const owesNothing = balance <= 0;
  const morePlans = Math.max(0, (stats.activeSubscriptions ?? 0) - 1);
  const viewPlans =
    stats.clientId && plansOp?.allowed ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setPlansOpen(true)}
      >
        <History className="size-3.5" />
        {t("dashboard.client.viewPlans")}
      </Button>
    ) : null;

  return (
    <div className="space-y-6">
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-3">
        {/* One card for the latest plan — a client may hold several. */}
        {subscription ? (
          <div className="rounded-xl bg-card ring-1 ring-foreground/5 p-5 shadow-sm lg:col-span-2">
            <div className="flex items-start gap-4">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl",
                  TONES.blue,
                )}
              >
                <CreditCard className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.client.latestPlan")}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <p className="truncate font-heading text-2xl font-semibold tracking-tight">
                    {subscription.planTitle}
                  </p>
                  <Badge
                    variant={subscription.isTrialActive ? "warning" : "success"}
                  >
                    {subscription.isTrialActive
                      ? t("dashboard.client.trialBadge")
                      : t(`common.subscriptionStatus.${subscription.status}`)}
                  </Badge>
                </div>
                {subscription.price != null ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {formatBillingMoney(
                        subscription.price,
                        subscription.billingCurrency,
                        intlLocale,
                      )}
                    </span>
                    {subscription.billingFrequency
                      ? ` / ${subscription.billingFrequency
                          .replaceAll("_", " ")
                          .toLowerCase()}`
                      : ""}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-4 text-sm">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <CalendarClock className="size-4" />
                {t("dashboard.client.kpis.accessUntil")}:
                <span className="font-medium text-foreground">
                  {subscription.accessUntil
                    ? formatDate(subscription.accessUntil)
                    : t("common.status.none")}
                </span>
              </span>
              {subscription.isTrialActive && subscription.trialEndsAt ? (
                <span className="text-muted-foreground">
                  {t("dashboard.client.trialEnds", {
                    date: formatDate(subscription.trialEndsAt),
                  })}
                </span>
              ) : null}
              <span className="ms-auto flex items-center gap-3">
                {morePlans > 0 ? (
                  <span className="text-xs text-muted-foreground">
                    {t("dashboard.client.morePlans", { count: morePlans })}
                  </span>
                ) : null}
                {viewPlans}
              </span>
            </div>
          </div>
        ) : (
          <EmptyState
            className="py-8 lg:col-span-2"
            icon={CreditCard}
            title={t("dashboard.client.noSubscription")}
            action={viewPlans}
          />
        )}

        {/* What the client owes — the one figure they act on. */}
        <div className="flex flex-col justify-between gap-4 rounded-xl bg-card ring-1 ring-foreground/5 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                {t("dashboard.client.kpis.outstandingBalance")}
              </p>
              <Select
                value={balanceCurrency}
                onValueChange={setPickedCurrency}
              >
                <SelectTrigger
                  size="sm"
                  className="w-24"
                  aria-label={t("common.fields.currency")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(ESubscriptionBillingCurrency).map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-lg",
                owesNothing ? TONES.green : TONES.amber,
              )}
            >
              {owesNothing ? (
                <CheckCircle2 className="size-5" />
              ) : (
                <Wallet className="size-5" />
              )}
            </span>
          </div>
          <p className="truncate font-heading text-3xl font-semibold tracking-tight">
            {formatBillingMoney(balance, balanceCurrency, intlLocale)}
          </p>
        </div>
      </div>

      {/* The same subscriptions card staff see on the client's detail page. */}
      {stats.clientId && plansOpen ? (
        <Modal
          open
          title={t("dashboard.client.viewPlans")}
          onClose={() => setPlansOpen(false)}
          className={MODAL_LARGE_CLASS}
        >
          <ClientSubscriptionsCard
            store={store}
            clientId={stats.clientId}
            canEnd={stats.canCancelSubscription === true}
          />
        </Modal>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
      <CardPanel title={t("dashboard.client.sections.recentInvoices")}>
        {invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("dashboard.client.empty.invoices")}
          </p>
        ) : (
          <ul className="divide-y">
            {invoices.map((invoice) => {
              const status = invoice.status as EBillingStatus;
              return (
                <li
                  key={invoice.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {invoice.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(invoice.dueDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-medium tabular-nums">
                      {<Money
                        value={invoice.amount}
                        currency={invoice.billingCurrency}
                        symbol={symbol}
                      />}
                    </span>
                    <Badge
                      variant={BILLING_STATUS_VARIANTS[status] ?? "secondary"}
                    >
                      {BILLING_STATUS_KEYS[status]
                        ? t(BILLING_STATUS_KEYS[status])
                        : invoice.status.replaceAll("_", " ")}
                    </Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardPanel>

      {/* The client's own plans only, soonest renewal first. */}
      <CardPanel title={t("dashboard.client.sections.upcomingRenewals")}>
        {renewals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("dashboard.client.empty.renewals")}
          </p>
        ) : (
          <ul className="divide-y">
            {renewals.map((renewal) => (
              <li
                key={renewal.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {renewal.planTitle}
                  </p>
                  {renewal.price != null ? (
                    <p className="text-xs text-muted-foreground">
                      {formatBillingMoney(
                        renewal.price,
                        renewal.billingCurrency,
                        intlLocale,
                      )}
                    </p>
                  ) : null}
                </div>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarClock className="size-3.5" />
                  {renewal.accessUntil
                    ? formatDate(renewal.accessUntil)
                    : t("common.status.none")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardPanel>
      </div>
    </div>
  );
}
