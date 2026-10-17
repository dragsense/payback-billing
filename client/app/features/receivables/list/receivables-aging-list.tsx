import { AlertTriangle, BookOpenText, HandCoins, Scale, Wallet } from "lucide-react";
import type {
  IReceivablesAging,
  IReceivablesAgingRow,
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

const BUCKETS = [
  "notDue",
  "days0To30",
  "days31To60",
  "days61To90",
  "daysOver90",
] as const;

/** Client rows shown at first, and added by each "show more". */
const PAGE = 50;

/** Twelve months back, `YYYY-MM-DD` — where a ledger opens from. */
const yearAgo = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 1);
  return date.toISOString().slice(0, 10);
};

/** A client row, or the totals row under them. */
type TRow = IReceivablesAgingRow & { isTotal?: boolean };

/**
 * What each client owes, by how far past due it is — and, across the top,
 * what that adds up to. A client's row opens their ledger.
 */
export function ReceivablesAgingList({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const ledgerOp = useOp(store, "getClientLedger");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);

  const aging = data as IReceivablesAging | undefined;
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("receivables.loadFailed")
        : null;

  // Narrowed by name here: the totals stay those of every client.
  const matching = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const all = aging?.rows ?? [];
    return needle
      ? all.filter((row) => row.companyName.toLowerCase().includes(needle))
      : all;
  }, [aging, search]);

  const rows = useMemo<TRow[]>(() => {
    if (!aging || aging.rows.length === 0) return [];
    // A total per currency — amounts in different currencies are not added.
    return [
      ...matching.slice(0, shown),
      ...aging.totals.map((total) => ({
        ...total,
        companyId: `total-${total.currency}`,
        companyName: t("receivables.totalIn", { currency: total.currency }),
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
        id: "client",
        header: t("receivables.fields.client"),
        cell: ({ row }) => (
          <p
            className={cn(
              "truncate",
              row.original.isTotal ? "font-semibold" : "font-medium",
            )}
          >
            {row.original.companyName || t("common.status.dash")}
          </p>
        ),
      },
      ...BUCKETS.map(
        (bucket): TableColumnDef<TRow> => ({
          id: bucket,
          header: t(`receivables.buckets.${bucket}`),
          meta: { align: "right", className: "tabular-nums" },
          cell: ({ row }) =>
            amount(row.original[bucket], row.original, bucket === "daysOver90"),
        }),
      ),
      {
        id: "advances",
        header: t("receivables.fields.advances"),
        meta: { align: "right", className: "tabular-nums" },
        // Unused money the client left with us — flagged so it is applied
        // before a new receipt is taken.
        cell: ({ row }) =>
          row.original.advances > 0 && !row.original.isTotal ? (
            <span
              className="inline-flex flex-col items-end gap-0.5"
              title={t("clientReceipts.advances.title")}
            >
              {amount(row.original.advances, row.original)}
              <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                {t("receivables.advanceAvailable")}
              </span>
            </span>
          ) : (
            amount(row.original.advances, row.original)
          ),
      },
      {
        id: "net",
        header: t("receivables.fields.net"),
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
                    id: row.original.companyId,
                    name: row.original.companyName,
                  },
                  {
                    companyId: row.original.companyId,
                    currency: row.original.currency,
                    // The last year to begin with: what came before is in the
                    // opening balance, and the dates can be widened.
                    from: yearAgo(),
                    to: "",
                  },
                )
              }
            >
              <BookOpenText className="size-3.5" />
              {t("receivables.ledger.action")}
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
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <StatCard
              variant="plain"
              icon={Wallet}
              tone="blue"
              label={t("receivables.cards.outstanding")}
              value={card(total.outstanding)}
              hint={
                aging
                  ? t("receivables.asOf", { date: formatDate(aging.asOf) })
                  : null
              }
            />
            <StatCard
              variant="plain"
              icon={AlertTriangle}
              tone="red"
              label={t("receivables.cards.overdue")}
              value={card(overdue)}
              hint={t("receivables.cards.overdueHint")}
            />
            <StatCard
              variant="plain"
              icon={HandCoins}
              tone="teal"
              label={t("receivables.cards.advances")}
              value={card(total.advances)}
              hint={t("receivables.cards.advancesHint")}
            />
            <StatCard
              variant="plain"
              icon={Scale}
              tone="green"
              label={t("receivables.cards.net")}
              value={card(total.net)}
              hint={t("receivables.cards.netHint")}
            />
          </div>
        );
      })}

      {(aging?.rows.length ?? 0) > 10 ? (
        <Input
          className="max-w-xs"
          value={search}
          placeholder={t("receivables.searchPlaceholder")}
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
        emptyText={t("receivables.empty")}
      />
      {matching.length > shown ? (
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            {t("receivables.showing", {
              shown,
              total: matching.length,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShown(shown + PAGE)}
          >
            {t("receivables.showMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
