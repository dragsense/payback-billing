import type { IClient, IPaginatedResponse } from "@payback-billing/contracts";
import { Link } from "react-router";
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
import type { QueryOpComponentProps } from "~/ops";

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
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const toRoute = useLevelRoute();

  const page = data as IPaginatedResponse<ClientRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clients.loadFailed")
        : null;

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("clients.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("clients.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.name")}</TableHead>
                <TableHead>{t("common.fields.email")}</TableHead>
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
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        asChild
                      >
                        <Link
                          to={toRoute(APP_ROUTES.CLIENT_DETAIL).replace(":id", row.id)}
                        >
                          {t("common.actions.open")}
                        </Link>
                      </Button>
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
            setParams({
              ...params,
              page: Number(params.page ?? 1) + 1,
            })
          }
        />
      ) : null}
    </>
  );
}
