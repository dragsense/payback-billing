import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { EStaffPayType, type IStaffPayment } from "@payback-billing/contracts";
import { DataTable, type TableColumnDef, Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { formatAmount, STAFF_PAY_TYPE_KEYS } from "../../format";

/** The filter's "every type" choice — a select item cannot have an empty value. */
const ALL_TYPES = "all";

/**
 * Every payment made to the staff member, newest first — they arrive on the
 * staff row itself (`GET /staff/:id`), so this section needs no op of its own,
 * and the pay-type filter narrows them right here.
 */
export function PaymentsSection({
  payments,
  currencySymbol,
  onEdit,
}: {
  payments: IStaffPayment[];
  /** The business's default currency — `IStaff.currencySymbol`. */
  currencySymbol?: string;
  /** Omitted when the user may not change payments — the row then has no button. */
  onEdit?: (payment: IStaffPayment) => void;
}) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  const [type, setType] = useState<string>(ALL_TYPES);
  const shown = useMemo(
    () =>
      type === ALL_TYPES
        ? payments
        : payments.filter((payment) => payment.payType === type),
    [payments, type],
  );
  // Only on-demand payments carry a total, so the column appears only for them.
  const hasTotals = payments.some((payment) => payment.totalAmount !== null);
  // Likewise hours — only payments made at an hourly rate carry them.
  const hasHours = payments.some((payment) => payment.hours !== null);

  const columns = useMemo<TableColumnDef<IStaffPayment>[]>(
    () => [
      {
        id: "paymentDate",
        header: t("staff.pay.paymentDate"),
        cell: ({ row }) => (
          <>
            <span className="font-medium">
              {formatDate(row.original.paymentDate)}
            </span>
            {row.original.notes ? (
              <span className="block text-xs text-muted-foreground">
                {row.original.notes}
              </span>
            ) : null}
          </>
        ),
      },
      {
        id: "payType",
        header: t("staff.pay.type"),
        cell: ({ row }) => t(STAFF_PAY_TYPE_KEYS[row.original.payType]),
      },
      ...(hasHours
        ? [
            {
              id: "hours",
              header: t("staff.pay.hours"),
              meta: { align: "right" as const, className: "tabular-nums" },
              cell: ({ row }) =>
                row.original.hours === null
                  ? t("common.status.dash")
                  : row.original.hours.toLocaleString(intlLocale),
            } satisfies TableColumnDef<IStaffPayment>,
          ]
        : []),
      ...(hasTotals
        ? [
            {
              id: "totalAmount",
              header: t("staff.pay.totalAmount"),
              meta: { align: "right" as const, className: "tabular-nums" },
              cell: ({ row }) =>
                row.original.totalAmount === null
                  ? t("common.status.dash")
                  : <Money value={row.original.totalAmount} symbol={currencySymbol} />,
            } satisfies TableColumnDef<IStaffPayment>,
          ]
        : []),
      {
        id: "amount",
        header: t("staff.pay.paidAmount"),
        meta: { align: "right", className: "font-semibold tabular-nums" },
        cell: ({ row }) => <Money value={row.original.amount} symbol={currencySymbol} />,
      },
      ...(onEdit
        ? [
            {
              id: "actions",
              header: t("common.fields.actions"),
              meta: { align: "right" as const },
              cell: ({ row }) => (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={t("staff.pay.editPayment")}
                  title={t("staff.pay.editPayment")}
                  onClick={() => onEdit(row.original)}
                >
                  <Pencil className="size-3.5" />
                </Button>
              ),
            } satisfies TableColumnDef<IStaffPayment>,
          ]
        : []),
    ],
    [t, formatDate, intlLocale, currencySymbol, hasTotals, hasHours, onEdit],
  );

  return (
    <section id="payments" className="scroll-mt-20 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("staff.pay.history")}
        </h2>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger
            className="h-8 w-40"
            aria-label={t("staff.pay.type")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_TYPES}>{t("staff.pay.allTypes")}</SelectItem>
            {Object.values(EStaffPayType).map((value) => (
              <SelectItem key={value} value={value}>
                {t(STAFF_PAY_TYPE_KEYS[value])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DataTable
        columns={columns}
        items={shown}
        emptyText={t("staff.pay.empty")}
      />
    </section>
  );
}
