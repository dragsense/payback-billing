import type { IBillingLineItem } from "@payback-billing/contracts";
import { useMemo } from "react";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { formatMoney } from "../../format";

export function LineItemsSection({
  lineItems,
  currency,
  locale,
}: {
  lineItems: IBillingLineItem[];
  currency: string | null | undefined;
  locale: string;
}) {
  const { t } = useI18n();

  const columns = useMemo<TableColumnDef<IBillingLineItem>[]>(
    () => [
      {
        id: "description",
        header: t("common.fields.description"),
        meta: { className: "min-w-0" },
        cell: ({ row }) => (
          <>
            <p className="truncate font-medium">{row.original.description}</p>
            {row.original.notes ? (
              <p className="truncate text-xs text-muted-foreground">
                {row.original.notes}
              </p>
            ) : null}
          </>
        ),
      },
      {
        accessorKey: "quantity",
        header: t("billings.fields.quantity"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "unitPrice",
        header: t("billings.fields.unitPrice"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          formatMoney(Number(row.original.unitPrice), currency, locale),
      },
      {
        accessorKey: "taxAuthority",
        header: t("billings.fields.taxAuthority"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        meta: { align: "right" },
        cell: ({ row }) =>
          formatMoney(
            Number(row.original.quantity) * Number(row.original.unitPrice),
            currency,
            locale,
          ),
      },
    ],
    [t, currency, locale],
  );

  return (
    <section id="lineItems" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("billings.detail.lineItems")}
      </h2>
      <DataTable
        columns={columns}
        items={lineItems}
        emptyText={t("billings.detail.noLineItems")}
      />
    </section>
  );
}
