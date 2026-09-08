import type { IPaginatedResponse, ISubscription } from "@payback-billing/contracts";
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
import { useI18n } from "~/hooks";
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
  const updateOp = useOp(store, "updateSubscription");

  if (updateOp.kind !== "mutation") {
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
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("subscriptions.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("subscriptions.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("subscriptions.fields.title")}</TableHead>
                <TableHead>{t("subscriptions.fields.status")}</TableHead>
                <TableHead>{t("subscriptions.fields.price")}</TableHead>
                <TableHead>{t("subscriptions.fields.features")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {t(STATUS_LABEL_KEYS[row.status])}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {Number(row.price).toFixed(2)} {row.billingCurrency}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {(row.features ?? []).join(", ") ||
                      t("subscriptions.noFeatures")}
                  </TableCell>
                  <TableCell className="text-right">
                    {updateOp.allowed ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => updateOp.open(row)}
                      >
                        {t("common.actions.edit")}
                      </Button>
                    ) : null}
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
            setParams({ ...params, page: Number(params.page ?? 1) + 1 })
          }
        />
      ) : null}
    </>
  );
}
