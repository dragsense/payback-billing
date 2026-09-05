import type {
  IActivityLog,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import type { QueryOpComponentProps } from "~/ops";

export function ActivityLogsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const page = data as IPaginatedResponse<IActivityLog> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("activityLogs.loadFailed")
        : null;

  return (
    <Page
      title={t("activityLogs.title")}
      description={t("activityLogs.description")}
      actions={
        <Input
          className="w-48"
          placeholder={t("activityLogs.searchPlaceholder")}
          defaultValue={
            typeof params.search === "string" ? params.search : ""
          }
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            setParams({
              ...params,
              page: 1,
              search: (e.target as HTMLInputElement).value.trim() || undefined,
            });
          }}
        />
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("activityLogs.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            title={row.description}
            actions={
              <span className="text-xs capitalize text-muted-foreground">
                {row.status}
              </span>
            }
          >
            <p className="text-sm text-muted-foreground">
              {[row.method, row.endpoint, row.type]
                .filter(Boolean)
                .join(" · ")}
              {row.createdAt
                ? ` · ${new Date(row.createdAt).toLocaleString(intlLocale)}`
                : ""}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("activityLogs.empty")}</p>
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
