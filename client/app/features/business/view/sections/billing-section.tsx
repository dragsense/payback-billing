import { useMemo } from "react";
import type { IBillingOutstandingSummary } from "@payback-billing/contracts";
import {
  DataTable,
  DetailStat,
  type TableColumnDef,
} from "~/components/layout-ui";
import { formatMoney } from "~/features/billings/format";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";

type RecentBilling = IBillingOutstandingSummary["recentBillings"][number];

/**
 * What the business owner owes — reads billings' `getOutstandingBillings`
 * op with the owner as recipient.
 */
export function BillingSection({
  summary,
}: {
  summary: IBillingOutstandingSummary | null | undefined;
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
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.billing")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <DetailStat
          label={t("businesses.detail.outstandingBalance")}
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
        emptyText={t("businesses.detail.noBillings")}
      />
    </section>
  );
}
