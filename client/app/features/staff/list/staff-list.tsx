import { Pencil } from "lucide-react";
import { Link } from "react-router";
import type { IStaff, IPaginatedResponse } from "@payback-billing/contracts";
import { ListPagination } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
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
  const toRoute = useLevelRoute();
  const editOp = useOp(store, "updateStaff");

  if (editOp.kind !== "mutation") {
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
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("staff.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("staff.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.name")}</TableHead>
                <TableHead>{t("common.fields.email")}</TableHead>
                <TableHead>{t("staff.fields.specialization")}</TableHead>
                <TableHead>{t("staff.fields.experience")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const name = row.user
                  ? `${row.user.firstName ?? ""} ${row.user.lastName ?? ""}`.trim()
                  : "";
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">
                      {name || t("common.status.dash")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.user?.email ?? t("common.status.dash")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.specialization ?? t("common.status.dash")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.experience != null
                        ? t("staff.yearsExperience", { count: row.experience })
                        : t("common.status.dash")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" asChild>
                          <Link to={toRoute(APP_ROUTES.STAFF_DETAIL).replace(":id", row.id)}>
                            {t("common.actions.open")}
                          </Link>
                        </Button>
                        {editOp.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => editOp.open(row)}
                          >
                            <Pencil className="size-3.5" />
                            {t("common.actions.edit")}
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {page ? (
        <ListPagination
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({
              ...params,
              page: Math.max(1, Number(params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            setParams({ ...params, page: Number(params.page ?? 1) + 1 })
          }
        />
      ) : null}
    </>
  );
}
