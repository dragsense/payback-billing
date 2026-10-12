import { BookOpenText } from "lucide-react";
import type {
  IPayablesAging,
  IPayablesAgingRow,
} from "@payback-billing/contracts";
import { useMemo, useState } from "react";
import {
  DataTable,
  Money,
  StatCard,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { AlertTriangle, HandCoins, Scale, Wallet } from "lucide-react";

const BUCKETS = [
  "notDue",
  "days0To30",
  "days31To60",
  "days61To90",
  "daysOver90",
] as const;

/** Supplier rows shown at first, and added by each "show more". */
const PAGE = 50;

/** A supplier row, or the totals row under them. */
type TRow = IPayablesAgingRow & { isTotal?: boolean };

/**
 * What is owed to each supplier, by how far past due it is — and, across the
 * top, what that adds up to. A supplier's row opens their ledger.
 */
export function PayablesAgingList({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const ledgerOp = useOp(store, "getSupplierLedger");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);

  const aging = data as IPayablesAging | undefined;
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("payables.loadFailed")
        : null;

  // Narrowed by name or code here: the totals stay those of every supplier.
  const matching = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const all = aging?.rows ?? [];
    return needle
      ? all.filter(
          (row) =>
            row.supplierName.toLowerCase().includes(needle) ||
            row.supplierCode.toLowerCase().includes(needle),
        )
      : all;
  }, [aging, search]);

  const rows = useMemo<TRow[]>(() => {
    if (!aging || aging.rows.length === 0) return [];
    // A total per currency — amounts in different currencies are not added.
    return [
      ...matching.slice(0, shown),
      ...aging.totals.map((total) => ({
        ...total,
        supplierId: `total-${total.currency}`,
        supplierCode: "",
        supplierName: t("payables.totalIn", { currency: total.currency }),
        isTotal: true,
      })),
    ];
  }, [aging, matching, shown, t]);

  const columns = useMemo<TableColumnDef<TRow>[]>(() => {
    const amount = (value: number, row: TRow, danger = false) =>
      value === 0 ? (
        <span className="text-muted-foreground">{t("common.status.dash")}</span>
      ) : (
        <span
          className={cn(
            row.isTotal && "font-semibold",
            danger && "text-destructive",
          )}
        >
          <Money value={value} currency={row.currency} />
        </span>
      );
    return [
      {
        id: "supplier",
        header: t("payables.fields.supplier"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p
              className={cn(
                "truncate",
                row.original.isTotal ? "font-semibold" : "font-medium",
              )}
            >
              {row.original.supplierName}
            </p>
            {row.original.supplierCode ? (
              <p className="truncate text-xs text-muted-foreground">
                {row.original.supplierCode}
              </p>
            ) : null}
          </div>
        ),
      },
      ...BUCKETS.map(
        (bucket): TableColumnDef<TRow> => ({
          id: bucket,
          header: t(`payables.buckets.${bucket}`),
          meta: { align: "right", className: "tabular-nums" },
          cell: ({ row }) =>
            amount(row.original[bucket], row.original, bucket === "daysOver90"),
        }),
      ),
      {
        id: "advances",
        header: t("payables.fields.advances"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => amount(row.original.advances, row.original),
      },
      {
        id: "net",
        header: t("payables.fields.net"),
        meta: { align: "right", className: "tabular-nums font-medium" },
        cell: ({ row }) => amount(row.original.net, row.original),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.isTotal ||
          !ledgerOp.allowed ||
          ledgerOp.kind !== "query" ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                ledgerOp.open(
                  {
                    id: row.original.supplierId,
                    name: row.original.supplierName,
                  },
                  {
                    supplierId: row.original.supplierId,
                    currency: row.original.currency,
                    from: "",
                    to: "",
                  },
                )
              }
            >
              <BookOpenText className="size-3.5" />
              {t("payables.ledger.action")}
            </Button>
          ),
      },
    ];
  }, [t, ledgerOp]);

  const totals = aging?.totals ?? [];

  return (
    <div className="space-y-4">
      {totals.map((total) => {
        const overdue =
          total.days0To30 +
          total.days31To60 +
          total.days61To90 +
          total.daysOver90;
        const card = (value: number) => (
          <Money value={value} currency={total.currency} threshold={1000} />
        );
        return (
        <div
          key={total.currency}
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            variant="plain"
            icon={Wallet}
            tone="blue"
            label={t("payables.cards.outstanding")}
            value={card(total.outstanding)}
            hint={
              aging ? t("payables.asOf", { date: formatDate(aging.asOf) }) : null
            }
          />
          <StatCard
            variant="plain"
            icon={AlertTriangle}
            tone="red"
            label={t("payables.cards.overdue")}
            value={card(overdue)}
            hint={t("payables.cards.overdueHint")}
          />
          <StatCard
            variant="plain"
            icon={HandCoins}
            tone="teal"
            label={t("payables.cards.advances")}
            value={card(total.advances)}
            hint={t("payables.cards.advancesHint")}
          />
          <StatCard
            variant="plain"
            icon={Scale}
            tone="green"
            label={t("payables.cards.net")}
            value={card(total.net)}
            hint={t("payables.cards.netHint")}
          />
        </div>
        );
      })}

      {(aging?.rows.length ?? 0) > 10 ? (
        <Input
          className="max-w-xs"
          value={search}
          placeholder={t("payables.searchPlaceholder")}
          onChange={(e) => {
            setSearch(e.target.value);
            setShown(PAGE);
          }}
        />
      ) : null}
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("payables.empty")}
      />
      {matching.length > shown ? (
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            {t("payables.showing", { shown, total: matching.length })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShown(shown + PAGE)}
          >
            {t("payables.showMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
