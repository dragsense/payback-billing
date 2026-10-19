import { formatQuantity, lineAmount, type IBillingLineItem } from "@payback-billing/contracts";
import { useMemo, type ReactNode } from "react";
import { DataTable, type TableColumnDef, Money } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { formatMoney } from "../../format";
import { SectionHeading } from "./section-heading";

export function LineItemsSection({
  lineItems,
  currency,
  locale,
  action,
}: {
  lineItems: IBillingLineItem[];
  currency: string | null | undefined;
  locale: string;
  action?: ReactNode;
}) {
  const { t } = useI18n();

  const columns = useMemo<TableColumnDef<IBillingLineItem>[]>(
    () => [
      {
        id: "description",
        header: t("common.fields.description"),
        meta: { className: "min-w-0 font-medium" },
        cell: ({ row }) => row.original.description,
      },
      {
        id: "quantity",
        header: t("billings.fields.quantity"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatQuantity(row.original.quantity, locale),
      },
      {
        id: "unitPrice",
        header: t("billings.fields.unitPrice"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          <Money value={Number(row.original.unitPrice)} currency={currency} decimals={8} />,
      },
      {
        id: "notes",
        header: t("common.fields.notes"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => (
          <span className="whitespace-pre-wrap">
            {row.original.notes || t("common.status.dash")}
          </span>
        ),
      },
      {
        id: "isTaxable",
        header: t("billings.fields.taxable"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.isTaxable
            ? t("common.status.yes")
            : t("common.status.no"),
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        meta: { align: "right" },
        cell: ({ row }) =>
          <Money value={lineAmount(row.original.quantity, row.original.unitPrice)} currency={currency} />,
      },
    ],
    [t, currency, locale],
  );

  return (
    <section id="lineItems" className="scroll-mt-20 space-y-2">
      <SectionHeading title={t("billings.detail.lineItems")} action={action} />
      <DataTable
        columns={columns}
        items={lineItems}
        emptyText={t("billings.detail.noLineItems")}
      />
    </section>
  );
}
