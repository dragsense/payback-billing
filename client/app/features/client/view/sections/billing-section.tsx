import { Download } from "lucide-react";
import { useMemo } from "react";
import type { IBillingOutstandingSummary } from "@payback-billing/contracts";
import { billingDownloadUrls } from "~/features/billings/api";
import { formatMoney } from "~/features/billings/format";
import {
  DataTable,
  DetailStat,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";

type RecentBilling = IBillingOutstandingSummary["recentBillings"][number];

/**
 * What the client owes — reads billings' `getOutstandingBillings` op with the
 * client's portal user as recipient. `userId` also drives the
 * receivable-aging export.
 */
export function BillingSection({
  summary,
  userId,
}: {
  summary: IBillingOutstandingSummary | null | undefined;
  userId?: string | null;
}) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();

  const columns = useMemo<TableColumnDef<RecentBilling>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("common.fields.title"),
        meta: { className: "font-medium" },
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        cell: ({ row }) =>
          formatMoney(row.original.amount, row.original.billingCurrency, intlLocale),
      },
      {
        accessorKey: "status",
        header: t("common.fields.status"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "dueDate",
        header: t("common.fields.dueDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.dueDate),
      },
    ],
    [t, formatDate, intlLocale],
  );

  const totals = summary?.totalOutstanding ?? [];

  return (
    <section id="billing" className="scroll-mt-20 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("clients.detail.billing")}
        </h2>
        {userId ? (
          <Button type="button" size="sm" variant="outline" asChild>
            <a href={billingDownloadUrls.receivableAging(userId)}>
              <Download className="size-3.5" />
              {t("clients.detail.exportReceivableAging")}
            </a>
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <DetailStat
          label={t("clients.detail.outstandingBalance")}
          value={
            totals.length
              ? totals
                  .map((item) =>
                    formatMoney(item.totalAmount, item.billingCurrency, intlLocale),
                  )
                  .join(" · ")
              : 0
          }
          hint={summary?.totalOutstandingCount ?? undefined}
        />
      </div>

      <DataTable
        columns={columns}
        items={summary?.recentBillings ?? []}
        emptyText={t("clients.detail.noBillings")}
      />
    </section>
  );
}
