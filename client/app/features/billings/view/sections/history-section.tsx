import type { IBillingHistory, IPaginatedResponse } from "@payback-billing/contracts";
import { ListPagination } from "~/components/layout-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

/**
 * Reads `GET /billings/:id/history` — an independent, paginated op (own
 * `queryKey`), so (unlike sibling sections that receive already-unwrapped
 * plain data) this one takes the live query `OpView` itself and drives its
 * own pagination via `setParams`.
 */
export function HistorySection({
  historyOp,
}: {
  historyOp: Extract<OpView, { kind: "query" }>;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  const page = historyOp.data as IPaginatedResponse<IBillingHistory> | undefined;
  const rows = page?.data ?? [];

  return (
    <section id="history" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("billings.detail.history")}
      </h2>
      {historyOp.isPending ? (
        <p className="text-sm text-muted-foreground">{t("billings.detail.loading")}</p>
      ) : null}
      {!historyOp.isPending && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.detail.noHistory")}
        </p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead>{t("billings.history.source")}</TableHead>
                <TableHead>{t("billings.history.message")}</TableHead>
                <TableHead>{t("billings.history.occurredAt")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.status}</TableCell>
                  <TableCell className="text-muted-foreground">{row.source}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.message ?? t("common.status.dash")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.occurredAt ? formatDate(row.occurredAt) : formatDate(row.createdAt)}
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
            historyOp.setParams({
              page: Math.max(1, Number(historyOp.params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            historyOp.setParams({
              page: Number(historyOp.params.page ?? 1) + 1,
            })
          }
        />
      ) : null}
    </section>
  );
}
