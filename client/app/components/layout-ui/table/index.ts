/**
 * App-wide table surfaces, built on TanStack Table (headless).
 *
 * ## Versioning
 * One version ships today: `DataTable` — takes `columns` + `items` and wires
 * TanStack's core row model. When a screen needs a shape this version cannot
 * express (a custom header row, merged/blank header cells, grouped columns, a
 * per-column search row, sorting), add the next version as its own file here
 * and opt into the row models it needs:
 *
 *   table/data-table.tsx   → DataTable      (v1, default — core row model)
 *   table/split-table.tsx  → SplitTable     (v2, custom header slots)
 *   …
 *
 * Every version composes `TableShell` and the shared state rows, so the
 * surface stays identical across versions. `AppTable` below is the alias the
 * app treats as its default — repointing it swaps the default everywhere,
 * the same way `Modal` and `Confirm` work.
 *
 * Pagination is never part of a table version. Render `ListPagination`
 * (`~/components/layout-ui`) beneath the table instead.
 *
 * Features import `TableColumnDef` from here, never `@tanstack/react-table`
 * directly — the library stays an implementation detail of this folder.
 */
export { DataTable, type DataTableProps } from "./data-table";

export { TableShell, type TableShellProps } from "./table-shell";

export {
  TableMessageRow,
  TableSkeletonRows,
  type TableMessageRowProps,
  type TableSkeletonRowsProps,
} from "./table-states";

export {
  TABLE_ALIGN_CLASS,
  type TableColumnAlign,
  type TableColumnDef,
  type TableColumnMeta,
  type TableStateProps,
} from "./types";

/** Default table version used app-wide. */
export { DataTable as AppTable } from "./data-table";
