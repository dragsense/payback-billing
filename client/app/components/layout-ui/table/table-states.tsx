import type { ReactNode } from "react";
import { Skeleton } from "~/components/ui/skeleton";
import { TableCell, TableRow } from "~/components/ui/table";
import { cn } from "~/lib/utils";

export type TableMessageRowProps = {
  colSpan: number;
  children: ReactNode;
  className?: string;
};

/** Single full-width row used for empty / error / loading copy. */
export function TableMessageRow({
  colSpan,
  children,
  className,
}: TableMessageRowProps) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className={cn("py-10 text-center text-sm text-muted-foreground", className)}
      >
        {children}
      </TableCell>
    </TableRow>
  );
}

export type TableSkeletonRowsProps = {
  /** Number of columns to fill. */
  columns: number;
  /** Placeholder rows to render. Default 5. */
  rows?: number;
  className?: string;
};

/** Placeholder rows shown while a table loads. */
export function TableSkeletonRows({
  columns,
  rows = 5,
  className,
}: TableSkeletonRowsProps) {
  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <TableRow key={`skeleton-${rowIndex}`} className="hover:bg-transparent">
          {Array.from({ length: columns }, (_, cellIndex) => (
            <TableCell key={`skeleton-${rowIndex}-${cellIndex}`}>
              <Skeleton className={cn("h-4 w-full max-w-[12rem]", className)} />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}
