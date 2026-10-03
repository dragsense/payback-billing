import { ExternalLink } from "lucide-react";
import {
  EBusinessStatus,
  type IOwnerDashboardStats,
} from "@payback-billing/contracts";
import { CardPanel, DetailStat } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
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
  const { t } = useI18n();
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
      <p className="text-sm text-muted-foreground">{t("dashboard.loading")}</p>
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

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DetailStat
          label={t("dashboard.owner.stats.totalBusinesses")}
          value={overview.totalBusinesses}
        />
        <DetailStat
          label={t("dashboard.owner.stats.activeBusinesses")}
          value={overview.activeBusinesses}
        />
        <DetailStat
          label={t("dashboard.owner.stats.suspendedBusinesses")}
          value={overview.suspendedBusinesses}
        />
        <DetailStat
          label={t("dashboard.owner.stats.subscribedBusinesses")}
          value={overview.subscribedBusinesses}
        />
      </div>

      <CardPanel title={t("dashboard.owner.billing.title")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DetailStat
            label={t("dashboard.owner.billing.pending")}
            value={billing.pending}
          />
          <DetailStat
            label={t("dashboard.owner.billing.overdue")}
            value={billing.overdue}
          />
          <DetailStat
            label={t("dashboard.owner.billing.paid")}
            value={billing.paid}
          />
          <DetailStat
            label={t("dashboard.owner.billing.outstanding")}
            value={
              billing.outstanding.length
                ? billing.outstanding.map((row) => (
                    <span key={row.currency} className="block tabular-nums">
                      {row.amount.toFixed(2)} {row.currency}
                    </span>
                  ))
                : t("dashboard.owner.billing.nothingOwed")
            }
          />
        </div>
      </CardPanel>

      <CardPanel title={t("dashboard.owner.businesses.title")}>
        {businesses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("dashboard.owner.noBusiness")}
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {businesses.map((business) => {
              const active = business.status === EBusinessStatus.ACTIVE;
              return (
                <li
                  key={business.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      <span className="truncate">{business.name}</span>
                      <Badge variant={active ? "success" : "destructive"}>
                        {t(
                          active
                            ? "dashboard.owner.businesses.active"
                            : "dashboard.owner.businesses.suspended",
                        )}
                      </Badge>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[
                        business.domain,
                        business.planTitle ??
                          t("dashboard.owner.businesses.noPlan"),
                        formatDate(business.createdAt),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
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
                </li>
              );
            })}
          </ul>
        )}
      </CardPanel>
    </div>
  );
}
