import { AlertTriangle, BookOpenText, HandCoins, Scale, Wallet } from "lucide-react";
import {
  receivablesAgingQuerySchema,
  type IReceivablesAging,
  type IReceivablesAgingRow,
} from "@payback-billing/contracts";
import { useEffect, useMemo, useState } from "react";
import {
  DataTable,
  ListPagination,
  Money,
  StatCard,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { useClientOptions } from "~/features/sales-documents";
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

/** The filters over the list. */
const filterSchema = receivablesAgingQuerySchema.pick({
  companyId: true,
});

/** Every amount on a row — what the page total adds up. */
const AMOUNTS = [...BUCKETS, "outstanding", "advances", "net"] as const;

/** Twelve months back, `YYYY-MM-DD` — where a ledger opens from. */
const yearAgo = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 1);
  return date.toISOString().slice(0, 10);
};

/** A client row, or the totals row under them. */
type TRow = IReceivablesAgingRow & { isTotal?: boolean };

type TTotal = NonNullable<IReceivablesAging["totals"]>[number];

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
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const ledgerOp = useOp(store, "getClientLedger");
  const clients = useClientOptions(store);

  // The client filter's choices.
  useEffect(() => {
    clients.search("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const aging = data as IReceivablesAging | undefined;
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("receivables.loadFailed")
        : null;

  // The totals over every client come with the first page only; later pages
  // keep them. Back to the first page if they are of another currency.
  const [kept, setKept] = useState<IReceivablesAging["totals"]>(null);
  const [keptCurrency, setKeptCurrency] = useState<string | null>(null);
  useEffect(() => {
    if (!aging) return;
    if (aging.totals) {
      setKept(aging.totals);
      setKeptCurrency(aging.currency);
    } else if (keptCurrency !== aging.currency) {
      setParams({ ...params, page: 1 });
    }
  }, [aging]); // eslint-disable-line react-hooks/exhaustive-deps
  const totals = aging?.totals ?? kept ?? [];

  const totalRow = (total: TTotal, label: string): TRow => ({
    ...total,
    companyId: `total-${total.currency}`,
    companyName: label,
    isTotal: true,
  });

  // The clients on this page added up, under them — worked out again on
  // every page.
  const rows = useMemo<TRow[]>(() => {
    if (!aging || aging.rows.length === 0) return [];
    const cents = (key: (typeof AMOUNTS)[number]) =>
      aging.rows.reduce((sum, row) => sum + Math.round(row[key] * 100), 0) /
      100;
    const pageTotal = {
      currency: aging.currency,
      ...Object.fromEntries(AMOUNTS.map((key) => [key, cents(key)])),
    } as TTotal;
    return [
      ...aging.rows,
      totalRow(
        pageTotal,
        t("receivables.totalIn", { currency: aging.currency }),
      ),
    ];
  }, [aging, t]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every client added up, above the list.
  const overallRows = totals.map((total) =>
    totalRow(
      total,
      t("receivables.overallTotalIn", { currency: total.currency }),
    ),
  );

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

      <ListFilters
        schema={filterSchema}
        params={params}
        setParams={setParams}
        names={["companyId"]}
        fieldConfig={{
          companyId: {
            type: "combobox",
            label: t("salesDocuments.client"),
            options: clients.options,
            onSearch: clients.search,
          },
        }}
      />
      {overallRows.length > 0 && rows.length > 0 ? (
        <DataTable columns={columns} items={overallRows} />
      ) : null}
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("receivables.empty")}
      />
      {aging && aging.lastPage > 1 ? (
        <ListPagination
          page={aging.page}
          lastPage={aging.lastPage}
          hasNextPage={aging.hasNextPage}
          onPrevious={() =>
            setParams({ ...params, page: Math.max(1, aging.page - 1) })
          }
          onNext={() => setParams({ ...params, page: aging.page + 1 })}
        />
      ) : null}
    </div>
  );
}
