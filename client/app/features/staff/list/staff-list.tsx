import { Pencil } from "lucide-react";
import type { IStaff, IPaginatedResponse } from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

type StaffRow = IStaff & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

export function StaffList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const createOp = useOp(store, "createStaff");
  const editOp = useOp(store, "updateStaff");

  if (createOp.kind !== "mutation" || editOp.kind !== "mutation") {
    return null;
  }

  const page = data as IPaginatedResponse<StaffRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("staff.loadFailed")
        : null;

  return (
    <Page
      title={t("staff.title")}
      description={t("staff.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("staff.new")}
          </Button>
        ) : null
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("staff.loading")}</p>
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
                editOp.allowed ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => editOp.open(row)}
                  >
                    <Pencil className="size-3.5" />
                    {t("common.actions.edit")}
                  </Button>
                ) : null
              }
            >
              <p className="text-sm text-muted-foreground">
                {row.user?.email ?? t("common.status.dash")}
                {row.specialization ? ` · ${row.specialization}` : ""}
                {row.experience != null
                  ? ` · ${t("staff.yearsExperience", { count: row.experience })}`
                  : ""}
              </p>
            </CardRow>
          );
        })}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("staff.empty")}</p>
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
              setParams({ ...params, page: Number(params.page ?? 1) + 1 })
            }
          >
            {t("common.actions.next")}
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
