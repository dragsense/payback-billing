import type { IClient, IPaginatedResponse } from "@payback-billing/contracts";
import { Link } from "react-router";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

type ClientRow = IClient & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

export function ClientList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const createOp = useOp(store, "createClient");

  if (createOp.kind !== "mutation") {
    return null;
  }

  const page = data as IPaginatedResponse<ClientRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clients.loadFailed")
        : null;

  return (
    <Page
      title={t("clients.title")}
      description={t("clients.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("clients.new")}
          </Button>
        ) : null
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("clients.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const name = row.user
            ? `${row.user.firstName ?? ""} ${row.user.lastName ?? ""}`.trim()
            : "";
          return (
            <CardRow
              key={row.id}
              title={name || row.user?.email || t("common.status.dash")}
              actions={
                <Button type="button" variant="outline" size="sm" asChild>
                  <Link to={APP_ROUTES.CLIENT_DETAIL.replace(":id", row.id)}>
                    {t("common.actions.open")}
                  </Link>
                </Button>
              }
            >
              <p className="text-sm text-muted-foreground">
                {row.user?.email ?? t("common.status.dash")}
              </p>
            </CardRow>
          );
        })}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("clients.empty")}</p>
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
