import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { cn } from "~/lib/utils";
import { TableShell } from "./table-shell";
import { TableMessageRow, TableSkeletonRows } from "./table-states";
import {
  TABLE_ALIGN_CLASS,
  type TableColumnDef,
  type TableStateProps,
} from "./types";

export type DataTableProps<TRow> = TableStateProps & {
  /** TanStack column definitions — header and cell rendering come from these. */
  columns: TableColumnDef<TRow>[];
  /** Rows to render. */
  items: TRow[];
  /** Row id resolver. Defaults to `row.id`, falling back to the index. */
  getRowId?: (row: TRow, index: number) => string;
  /** Row click handler — rows become clickable when set. */
  onRowClick?: (row: TRow) => void;
  /** Optional `<tfoot>` content (totals, aggregates). Not pagination. */
  footer?: ReactNode;
  /** Skeleton rows while `isPending`. Default 5. */
  skeletonRows?: number;
  className?: string;
  tableClassName?: string;
};

function defaultRowId<TRow>(row: TRow, index: number): string {
  const id = (row as { id?: string | number } | null)?.id;
  return id != null ? String(id) : String(index);
}

/**
 * Default table version — columns in, rows out.
 *
 * A thin shell over TanStack Table's core row model: TanStack owns the column
 * model and rendering, this component owns the app's bordered surface plus
 * the loading / error / empty states. Column styling travels on `meta`
 * (`align`, `className`, `headerClassName`, `width`).
 *
 * Only the core row model is wired here — the next table version adds
 * sorting / filtering / visibility by opting into further row models.
 * Pagination is deliberately **not** part of any version: render
 * `<ListPagination />` beneath the table.
 *
 * @example
 * <DataTable
 *   columns={columns}
 *   items={rows}
 *   isPending={isPending}
 *   error={errorMessage}
 *   emptyText={t("products.empty")}
 * />
 * <ListPagination page={page} lastPage={lastPage} … />
 */
export function DataTable<TRow>({
  columns,
  items,
  getRowId = defaultRowId,
  onRowClick,
  footer,
  isPending = false,
  error = null,
  loadingText,
  emptyText,
  skeletonRows = 5,
  className,
  tableClassName,
}: DataTableProps<TRow>) {
  const table = useReactTable({
    data: items,
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
  });

  const colSpan = Math.max(table.getVisibleFlatColumns().length, 1);
  const rows = table.getRowModel().rows;
  const isEmpty = !isPending && !error && rows.length === 0;

  return (
    <TableShell className={className}>
      <Table className={tableClassName}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                return (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    style={meta?.width ? { width: meta.width } : undefined}
                    className={cn(
                      TABLE_ALIGN_CLASS[meta?.align ?? "left"],
                      meta?.headerClassName,
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>

        <TableBody>
          {error ? (
            <TableMessageRow colSpan={colSpan} className="text-destructive">
              {error}
            </TableMessageRow>
          ) : isPending ? (
            loadingText ? (
              <TableMessageRow colSpan={colSpan}>{loadingText}</TableMessageRow>
            ) : (
              <TableSkeletonRows columns={colSpan} rows={skeletonRows} />
            )
          ) : isEmpty ? (
            <TableMessageRow colSpan={colSpan}>{emptyText}</TableMessageRow>
          ) : (
            rows.map((row) => (
              <TableRow
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                className={onRowClick ? "cursor-pointer" : undefined}
              >
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta;
                  return (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        TABLE_ALIGN_CLASS[meta?.align ?? "left"],
                        meta?.className,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))
          )}
        </TableBody>

        {footer ? <TableFooter>{footer}</TableFooter> : null}
      </Table>
    </TableShell>
  );
}
