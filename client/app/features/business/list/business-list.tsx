import type { IBusiness, IPaginatedResponse } from "@payback-billing/contracts";
import { Link } from "react-router";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function BusinessList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const createOp = useOp(store, "createBusiness");

  if (createOp.kind !== "mutation") {
    return null;
  }

  const page = data as IPaginatedResponse<IBusiness> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("businesses.loadFailed")
        : null;

  return (
    <Page
      title={t("businesses.title")}
      description={t("businesses.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("businesses.new")}
          </Button>
        ) : null
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            title={row.name}
            actions={
              <Button type="button" variant="outline" size="sm" asChild>
                <Link
                  to={APP_ROUTES.BUSINESS_DETAIL.replace(":id", row.id)}
                >
                  {t("common.actions.open")}
                </Link>
              </Button>
            }
          >
            <p className="text-sm text-muted-foreground">
              {row.subdomain ?? t("businesses.noSubdomain")}
              {row.includeFeatures?.length
                ? ` · ${t("businesses.fields.includeFeatures")}: ${row.includeFeatures.join(", ")}`
                : ""}
              {row.excludeFeatures?.length
                ? ` · ${t("businesses.fields.excludeFeatures")}: ${row.excludeFeatures.join(", ")}`
                : ""}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("businesses.empty")}
          </p>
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
