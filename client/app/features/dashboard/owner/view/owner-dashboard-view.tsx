import { ExternalLink } from "lucide-react";
import { useNavigate } from "react-router";
import type { IOwnerDashboardStats } from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function OwnerDashboardView({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { formatDate } = useDateFormat();
  const openBusiness = useOp(store, "impersonateMyBusiness");
  const stats = data as IOwnerDashboardStats | undefined;
  const business = stats?.business ?? null;
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  if (openBusiness.kind !== "mutation") return null;

  return (
    <>
      {isPending && !stats ? (
        <p className="text-sm text-muted-foreground">
          {t("dashboard.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !business ? (
        <CardPanel>
          <p className="text-sm text-muted-foreground">
            {t("dashboard.owner.noBusiness")}
          </p>
        </CardPanel>
      ) : null}

      {business ? (
        <CardPanel title={t("dashboard.owner.businessInfo.title")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {t("dashboard.owner.businessInfo.name")}
              </p>
              <p className="mt-1 text-lg font-semibold">{business.name}</p>
            </div>
            {business.subdomain ? (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.owner.businessInfo.subdomain")}
                </p>
                <p className="mt-1 text-lg font-semibold">
                  {business.subdomain}
                </p>
              </div>
            ) : null}
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {t("dashboard.owner.businessInfo.createdAt")}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {formatDate(business.createdAt)}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <Button
              type="button"
              size="lg"
              disabled={openBusiness.isPending}
              onClick={() =>
                openBusiness
                  .run(undefined)
                  .then(() => navigate(APP_ROUTES.DASHBOARD))
              }
            >
              <ExternalLink className="mr-2 size-4" />
              {openBusiness.isPending
                ? t("dashboard.owner.openBusiness.loading")
                : t("dashboard.owner.openBusiness.action")}
            </Button>
          </div>
        </CardPanel>
      ) : null}
    </>
  );
}
