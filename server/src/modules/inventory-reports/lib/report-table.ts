import {
  EInventoryReportColumnType,
  type EInventoryReport,
  type EReportGroup,
  type IInventoryReport,
  type IInventoryReportColumn,
  type TInventoryReportFilter,
} from "@payback-billing/contracts";

/** A column as a report declares it. */
export type TReportColumn = IInventoryReportColumn & {
  /**
   * The column shows what stock cost. It is left out — heading and values —
   * for a reader without `products:view_cost`.
   */
  cost?: boolean;
};

export type TReportParams = {
  tenantId: string | null;
  from: Date | null;
  to: Date | null;
  warehouseId: string | null;
  supplierId: string | null;
  productId: string | null;
  categoryId: string | null;
  clientId: string | null;
  staffId: string | null;
  currency: string | null;
  days: number | null;
};

export type TReportDefinition = {
  report: EInventoryReport;
  group: EReportGroup;
  title: string;
  usesFilters: TInventoryReportFilter[];
  /** The whole report is about cost — refused without `products:view_cost`. */
  needsCost: boolean;
  columns: TReportColumn[];
  /** The query and its parameters; every report's `$1` is the tenant. */
  query: (params: TReportParams) => { sql: string; values: unknown[] };
};

const T = EInventoryReportColumnType;

/** Column shorthands, so a report's columns read as a list. */
export const column = {
  text: (key: string, label: string): TReportColumn => ({
    key,
    label,
    type: T.TEXT,
  }),
  date: (key: string, label: string): TReportColumn => ({
    key,
    label,
    type: T.DATE,
  }),
  number: (key: string, label: string): TReportColumn => ({
    key,
    label,
    type: T.NUMBER,
  }),
  quantity: (key: string, label: string, total = false): TReportColumn => ({
    key,
    label,
    type: T.QUANTITY,
    ...(total ? { total } : {}),
  }),
  /** Money in the base currency. */
  money: (key: string, label: string, total = true): TReportColumn => ({
    key,
    label,
    type: T.MONEY,
    ...(total ? { total } : {}),
  }),
  /** Money in the row's own currency, read from `currencyKey`. */
  moneyIn: (
    key: string,
    label: string,
    currencyKey = "currency",
  ): TReportColumn => ({
    key,
    label,
    type: T.MONEY,
    currencyKey,
    total: true,
  }),
  /** A base-currency figure only a `view_cost` holder may see. */
  cost: (key: string, label: string, total = true): TReportColumn => ({
    key,
    label,
    type: T.MONEY,
    cost: true,
    ...(total ? { total } : {}),
  }),
};

const NUMERIC = new Set<EInventoryReportColumnType>([
  T.NUMBER,
  T.QUANTITY,
  T.MONEY,
]);

const round = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/**
 * A `date` column as `YYYY-MM-DD`. The driver hands a date back as a `Date`
 * at local midnight, so it is read with the local getters — going through
 * UTC could land on the day before.
 */
function dateOnly(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (!(value instanceof Date)) return String(value).slice(0, 10);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/**
 * Database rows as a report: numbers as numbers (Postgres sends numerics as
 * text), cost columns dropped for a reader who may not see them, and a totals
 * row for the columns that ask for one.
 *
 * Rows in different currencies get one totals row per currency, so "paid in
 * all" reads as "this much in rupees, this much in dollars" — a single sum
 * across currencies would be a made-up number.
 */
export function buildReport(
  definition: Pick<TReportDefinition, "report" | "title" | "columns">,
  rawRows: Record<string, unknown>[],
  options: { canViewCost: boolean; baseCurrency: string; generatedOn: string },
): IInventoryReport {
  const columns = definition.columns.filter(
    (col) => options.canViewCost || !col.cost,
  );
  const hidden = new Set(
    definition.columns.filter((col) => !columns.includes(col)).map((c) => c.key),
  );

  const rows = rawRows.map((raw) => {
    const row: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(raw)) {
      if (!hidden.has(key)) row[key] = value;
    }
    for (const col of columns) {
      const value = raw[col.key];
      if (col.type === T.DATE) {
        row[col.key] = dateOnly(value);
      } else if (NUMERIC.has(col.type)) {
        row[col.key] =
          value === null || value === undefined ? null : Number(value);
      }
    }
    return row;
  });

  const totalled = columns.filter((col) => col.total);
  // The column that says which currency a row is in, if the report has one.
  const currencyKey = totalled.find((col) => col.currencyKey)?.currencyKey;
  const sumOf = (group: Record<string, unknown>[]) => {
    const sums: Record<string, unknown> = {};
    for (const col of totalled) {
      const sum = group.reduce(
        (acc, row) => acc + (Number(row[col.key]) || 0),
        0,
      );
      sums[col.key] = round(sum, col.type === T.QUANTITY ? 4 : 2);
    }
    return sums;
  };

  let totals: Record<string, unknown>[] = [];
  if (rows.length > 0 && totalled.length > 0) {
    if (currencyKey) {
      const byCurrency = new Map<string, Record<string, unknown>[]>();
      for (const row of rows) {
        const currency = String(row[currencyKey] ?? "");
        byCurrency.set(currency, [...(byCurrency.get(currency) ?? []), row]);
      }
      totals = [...byCurrency.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, group]) => ({
          ...sumOf(group),
          [currencyKey]: currency || null,
        }));
    } else {
      totals = [sumOf(rows)];
    }
  }

  return {
    report: definition.report,
    title: definition.title,
    generatedOn: options.generatedOn,
    baseCurrency: options.baseCurrency,
    // `cost` is the server's own note — not part of what is sent.
    columns: columns.map(({ cost: _cost, ...col }) => col),
    rows,
    // The whole report — the service says otherwise when it cut it short.
    rowCount: rows.length,
    truncated: false,
    totals: totals.length > 0 ? totals : null,
  };
}
