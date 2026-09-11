import type { IBillingHistory, IPaginatedResponse } from "@payback-billing/contracts";
import { HistoryTimeline, ListPagination } from "~/components/layout-ui";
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

      <HistoryTimeline
        items={rows}
        isPending={historyOp.isPending}
        formatDate={formatDate}
        emptyText={t("billings.detail.noHistory")}
      />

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
