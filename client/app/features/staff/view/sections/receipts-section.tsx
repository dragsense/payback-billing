import { useMemo } from "react";
import type { IClientReceipt } from "@payback-billing/contracts";
import { DataTable, type TableColumnDef, Money } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";

/** Posted client receipts attributed to this staff member. */
export function ReceiptsSection({ receipts }: { receipts: IClientReceipt[] }) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  const columns = useMemo<TableColumnDef<IClientReceipt>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("staff.detail.receiptNumber"),
        meta: { className: "font-medium" },
      },
      {
        id: "client",
        header: t("clientReceipts.fields.client"),
        cell: ({ row }) =>
          row.original.company?.companyName ?? t("common.status.dash"),
      },
      {
        id: "amount",
        header: t("clientReceipts.fields.amount"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money
            value={Number(row.original.amount) || 0}
            currency={row.original.currency}
          />
        ),
      },
      {
        accessorKey: "receiptDate",
        header: t("clientReceipts.fields.receiptDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.receiptDate),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <Badge variant="secondary">
            {String(row.original.status).replaceAll("_", " ")}
          </Badge>
        ),
      },
    ],
    [t, formatDate],
  );

  return (
    <section id="receipts" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("staff.detail.receipts")}
      </h2>
      <DataTable
        columns={columns}
        items={receipts}
        emptyText={t("staff.detail.noReceipts")}
      />
    </section>
  );
}
