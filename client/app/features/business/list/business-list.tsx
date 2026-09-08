import type { IBusiness, IPaginatedResponse } from "@payback-billing/contracts";
import { Link, useNavigate } from "react-router";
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

export function BusinessList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const toRoute = useLevelRoute();
  const impersonate = useOp(store, "impersonateBusiness");

  if (impersonate.kind !== "mutation") return null;

  type BusinessRow = IBusiness & {
    user?: { firstName?: string; lastName?: string; email?: string } | null;
  };
  const page = data as IPaginatedResponse<BusinessRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("businesses.loadFailed")
        : null;

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.empty")}
        </p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.name")}</TableHead>
                <TableHead>{t("businesses.fields.owner")}</TableHead>
                <TableHead>{t("businesses.fields.subdomain")}</TableHead>
                <TableHead>{t("businesses.fields.includeFeatures")}</TableHead>
                <TableHead>{t("businesses.fields.excludeFeatures")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.user ? (
                      <div className="flex flex-col">
                        <span>
                          {[row.user.firstName, row.user.lastName]
                            .filter(Boolean)
                            .join(" ") || t("common.status.dash")}
                        </span>
                        <span className="text-xs">{row.user.email}</span>
                      </div>
                    ) : (
                      t("common.status.dash")
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.subdomain ?? t("businesses.noSubdomain")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.includeFeatures?.length
                      ? row.includeFeatures.join(", ")
                      : t("common.status.dash")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.excludeFeatures?.length
                      ? row.excludeFeatures.join(", ")
                      : t("common.status.dash")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" asChild>
                        <Link
                          to={toRoute(APP_ROUTES.BUSINESS_DETAIL).replace(":id", row.id)}
                        >
                          {t("common.actions.open")}
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={impersonate.isPending}
                        onClick={() =>
                          impersonate
                            .run({ businessId: row.id })
                            .then(() => navigate(APP_ROUTES.DASHBOARD))
                        }
                      >
                        {t("businesses.impersonate.action")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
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
