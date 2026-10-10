import type { EBillingStatus, IBilling } from "@payback-billing/contracts";
import { useMemo } from "react";
import { Link } from "react-router";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { APP_ROUTES } from "~/config/routes.config";
import {
  BILLING_STATUS_KEYS,
  BILLING_STATUS_VARIANTS,
  formatMoney,
} from "~/features/billings/format";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";

/**
 * Billings this staff member recorded a payment for — `listBillingsCollectedBy` (billings)
 * in `ops/core.ts` (`collectedByUserId`), an independent op rather
 * than a field bundled onto the staff entity.
 */
export function BillingsSection({ billings }: { billings: IBilling[] }) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  const toRoute = useLevelRoute();

  const columns = useMemo<TableColumnDef<IBilling>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("common.fields.title"),
        meta: { className: "font-medium" },
        // Each row opens its billing.
        cell: ({ row }) => (
          <Link
            to={toRoute(APP_ROUTES.BILLING_DETAIL).replace(
              ":id",
              row.original.id,
            )}
            className="hover:underline"
          >
            {row.original.title}
          </Link>
        ),
      },
      {
        id: "amount",
        header: t("common.fields.amount"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) =>
          formatMoney(
            Number(row.original.paidAmount ?? row.original.amount) || 0,
            row.original.billingCurrency,
            intlLocale,
          ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => {
          const status = row.original.status as EBillingStatus;
          return (
            <Badge variant={BILLING_STATUS_VARIANTS[status] ?? "secondary"}>
              {BILLING_STATUS_KEYS[status]
                ? t(BILLING_STATUS_KEYS[status])
                : String(row.original.status).replaceAll("_", " ")}
            </Badge>
          );
        },
      },
      {
        id: "dueDate",
        header: t("common.fields.dueDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.dueDate),
      },
    ],
    [t, formatDate, intlLocale, toRoute],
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
