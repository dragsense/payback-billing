import type { IPaginatedResponse, ISubscription } from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { STATUS_LABEL_KEYS } from "../form/options";

export function SubscriptionList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const createOp = useOp(store, "createSubscription");
  const updateOp = useOp(store, "updateSubscription");

  if (createOp.kind !== "mutation" || updateOp.kind !== "mutation") {
    return null;
  }

  const page = data as IPaginatedResponse<ISubscription> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("subscriptions.loadFailed")
        : null;

  return (
    <Page
      title={t("subscriptions.title")}
      description={t("subscriptions.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("subscriptions.new")}
          </Button>
        ) : null
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("subscriptions.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            title={row.title}
            actions={
              updateOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateOp.open(row)}
                >
                  {t("common.actions.edit")}
                </Button>
              ) : null
            }
          >
            <p className="text-sm text-muted-foreground">
              {t(STATUS_LABEL_KEYS[row.status])} · ${Number(row.price).toFixed(2)} ·{" "}
              {(row.features ?? []).join(", ") || t("subscriptions.noFeatures")}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("subscriptions.empty")}</p>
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
            {t("common.pagination.page", { page: page.page, last: page.lastPage })}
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
