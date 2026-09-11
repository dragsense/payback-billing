import type { IBilling } from "@payback-billing/contracts";
import { useMemo } from "react";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";

/**
 * Billings this staff member recorded a payment for — `listBillingsCollectedBy` (billings)
 * in `ops/core.ts` (`collectedByUserId`), an independent op rather
 * than a field bundled onto the staff entity.
 */
export function BillingsSection({ billings }: { billings: IBilling[] }) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  const columns = useMemo<TableColumnDef<IBilling>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("common.fields.title"),
        meta: { className: "font-medium" },
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        cell: ({ row }) => row.original.paidAmount ?? row.original.amount,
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
    [t, formatDate],
  );

  return (
    <section id="billings" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("staff.detail.billings")}
      </h2>
      <DataTable
        columns={columns}
        items={billings}
        emptyText={t("staff.detail.noBillings")}
      />
    </section>
  );
}
