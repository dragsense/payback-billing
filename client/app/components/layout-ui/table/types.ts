import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";

/** Horizontal alignment of a column's header and cells. */
export type TableColumnAlign = "left" | "center" | "right";

/**
 * Presentation options carried on a column's `meta`.
 * TanStack owns the data behaviour; `meta` carries our styling.
 */
export type TableColumnMeta = {
  align?: TableColumnAlign;
  /** Extra classes on every cell in this column. */
  className?: string;
  /** Extra classes on this column's header cell. */
  headerClassName?: string;
  /** Fixed column width (any CSS width, e.g. `"12rem"`). */
  width?: string;
};

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> extends TableColumnMeta {}
}

/**
 * A column definition — TanStack's `ColumnDef`, re-exported so features
 * import it from layout-ui and never reach for the library directly.
 *
 * `any` matches TanStack's own guidance for the value generic: columns in one
 * array hold different value types, and `unknown` breaks their assignability.
 *
 * @example
 * const columns: TableColumnDef<IProduct>[] = [
 *   { accessorKey: "name", header: t("common.fields.name") },
 *   {
 *     id: "actions",
 *     header: t("common.fields.actions"),
 *     meta: { align: "right" },
 *     cell: ({ row }) => <Button size="sm">{t("common.actions.open")}</Button>,
 *   },
 * ];
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TableColumnDef<TRow> = ColumnDef<TRow, any>;

/** Shared loading / error / empty copy for every table surface. */
export type TableStateProps = {
  /** Rows are loading — renders skeleton rows. */
  isPending?: boolean;
  /** Load failed — renders the error message instead of rows. */
  error?: string | null;
  /** Text while loading, when no skeleton is used. */
  loadingText?: ReactNode;
  /** Text when there are no rows. */
  emptyText?: ReactNode;
};

export const TABLE_ALIGN_CLASS: Record<TableColumnAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};
