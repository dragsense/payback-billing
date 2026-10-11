import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Plug,
  Wallet,
} from "lucide-react";
import {
  EBusinessStatus,
  type IOwnerDashboardStats,
} from "@payback-billing/contracts";
import { EmptyState, StatCard, StatSkeleton, Money } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { formatMoney } from "~/features/billings/format";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useOp, type QueryOpComponentProps } from "~/ops";

/**
 * The business owner's home: how many businesses they hold and how many are
 * running, what the platform has billed them, and each business with a way
 * into its portal.
 */
export function OwnerDashboardView({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  const openBusiness = useOp(store, "impersonateBusiness");
  const stats = data as IOwnerDashboardStats | undefined;
  const businesses = stats?.businesses ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  if (openBusiness.kind !== "mutation") return null;

  if (isPending && !stats) {
    return (
      <div className="space-y-4" aria-label={t("dashboard.loading")}>
        <StatSkeleton count={4} />
        <StatSkeleton count={3} className="lg:grid-cols-3" />
      </div>
    );
  }
  if (errorMessage || !stats) {
    return (
      <p className="text-sm text-destructive">
        {errorMessage ?? t("dashboard.loadFailed")}
      </p>
    );
  }

  const { overview, billing } = stats;
  const owesNothing = billing.outstanding.length === 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* The one figure that needs action: what is still owed. */}
        <StatCard
          variant="plain"
          size="lead"
          className="sm:col-span-2"
          icon={owesNothing ? CheckCircle2 : Wallet}
          tone={owesNothing ? "green" : "amber"}
          label={t("dashboard.owner.billing.outstanding")}
          value={
            owesNothing
              ? t("dashboard.owner.billing.nothingOwed")
              : billing.outstanding.map((row) => (
                  <p key={row.currency}>
                    {<Money value={row.amount} currency={row.currency} />}
                  </p>
                ))
          }
          hint={t("dashboard.owner.billing.outstandingHint", {
            pending: billing.pending,
            overdue: billing.overdue,
          })}
        />
        <StatCard
          variant="plain"
          icon={Building2}
          tone="blue"
          label={t("dashboard.owner.stats.totalBusinesses")}
          value={overview.totalBusinesses}
          hint={t("dashboard.owner.stats.businessesHint", {
            active: overview.activeBusinesses,
            suspended: overview.suspendedBusinesses,
          })}
        />
        <StatCard
          variant="plain"
          icon={Plug}
          tone="teal"
          label={t("dashboard.owner.integrations.title")}
          value={stats.integrations?.enabled ?? 0}
          hint={t("dashboard.owner.integrations.configuredCount", {
            count: stats.integrations?.configured ?? 0,
          })}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">
          {t("dashboard.owner.businesses.title")}
        </h2>
        {businesses.length === 0 ? (
          <EmptyState icon={Building2} title={t("dashboard.owner.noBusiness")} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {businesses.map((business) => {
              const active = business.status === EBusinessStatus.ACTIVE;
              return (
                <div
                  key={business.id}
                  className="flex flex-col gap-4 rounded-xl bg-card ring-1 ring-foreground/5 p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                        "bg-sky-500/10 text-sky-600 dark:text-sky-400",
                      )}
                    >
                      <Building2 className="size-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{business.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {business.domain ?? t("common.status.dash")}
                      </p>
                    </div>
                    <Badge variant={active ? "success" : "destructive"}>
                      {t(
                        active
                          ? "dashboard.owner.businesses.active"
                          : "dashboard.owner.businesses.suspended",
                      )}
                    </Badge>
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-3">
                    <div className="min-w-0 text-xs text-muted-foreground">
                      <p className="truncate text-sm font-medium text-foreground">
                        {business.planTitle ??
                          t("dashboard.owner.businesses.noPlan")}
                      </p>
                      <p>{formatDate(business.createdAt)}</p>
                    </div>
                    {openBusiness.allowed ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={openBusiness.isPending}
                        onClick={() =>
                          void openBusiness
                            .run({ businessId: business.id })
                            .catch(() => {})
                        }
                      >
                        <ExternalLink className="size-3.5" />
                        {t("dashboard.owner.openBusiness.action")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
