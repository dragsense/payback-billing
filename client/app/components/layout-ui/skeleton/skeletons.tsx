import { Skeleton } from "~/components/ui/skeleton";
import { Table, TableBody } from "~/components/ui/table";
import { cn } from "~/lib/utils";
import { TableShell } from "../table/table-shell";
import { TableSkeletonRows } from "../table/table-states";

export type TextSkeletonProps = {
  /** Number of lines. Default 3. */
  lines?: number;
  className?: string;
};

/** Paragraph placeholder — the last line is shortened. */
export function TextSkeleton({ lines = 3, className }: TextSkeletonProps) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className={cn("h-4 w-full", index === lines - 1 && "w-2/3")}
        />
      ))}
    </div>
  );
}

export type CardSkeletonProps = {
  /** Show the title / description header block. Default true. */
  header?: boolean;
  /** Body lines. Default 3. */
  lines?: number;
  className?: string;
};

/** Placeholder matching `CardPanel`'s header + body rhythm. */
export function CardSkeleton({
  header = true,
  lines = 3,
  className,
}: CardSkeletonProps) {
  return (
    <div className={cn("rounded-xl border border-border/70 bg-card p-6", className)}>
      {header ? (
        <div className="mb-4 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
      ) : null}
      <TextSkeleton lines={lines} />
    </div>
  );
}

export type ListSkeletonProps = {
  /** Number of rows. Default 5. */
  rows?: number;
  /** Show a leading avatar/icon block per row. Default false. */
  avatar?: boolean;
  className?: string;
};

/** Stacked rows for non-table lists (cards, feeds, notifications). */
export function ListSkeleton({
  rows = 5,
  avatar = false,
  className,
}: ListSkeletonProps) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-xl border border-border/70 p-3"
        >
          {avatar ? <Skeleton className="size-10 shrink-0 rounded-full" /> : null}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="h-8 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export type TableSkeletonProps = {
  /** Column count to fill. Default 5. */
  columns?: number;
  /** Row count. Default 5. */
  rows?: number;
  className?: string;
};

/** Whole-table placeholder for when the table itself is not mounted yet. */
export function TableSkeleton({
  columns = 5,
  rows = 5,
  className,
}: TableSkeletonProps) {
  return (
    <TableShell className={className}>
      <Table>
        <TableBody>
          <TableSkeletonRows columns={columns} rows={rows} />
        </TableBody>
      </Table>
    </TableShell>
  );
}

export type FormSkeletonProps = {
  /** Number of fields. Default 4. */
  fields?: number;
  /** Show the trailing submit-button block. Default true. */
  actions?: boolean;
  className?: string;
};

/** Label + control pairs matching `SchemaForm`'s spacing. */
export function FormSkeleton({
  fields = 4,
  actions = true,
  className,
}: FormSkeletonProps) {
  return (
    <div className={cn("space-y-4", className)}>
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
      {actions ? (
        <div className="flex justify-end gap-2 pt-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
      ) : null}
    </div>
  );
}

export type DetailSkeletonProps = {
  /** Label/value pairs. Default 6. */
  rows?: number;
  /** Pairs per row on `sm` and up. Default 2. */
  columns?: 1 | 2 | 3;
  className?: string;
};

/** Label/value grid for detail and view sections. */
export function DetailSkeleton({
  rows = 6,
  columns = 2,
  className,
}: DetailSkeletonProps) {
  const gridClass =
    columns === 1
      ? "grid-cols-1"
      : columns === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-3";

  return (
    <div className={cn("grid gap-4", gridClass, className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-4 w-40" />
        </div>
      ))}
    </div>
  );
}

export type StatSkeletonProps = {
  /** Number of stat tiles. Default 4. */
  count?: number;
  className?: string;
};

/** Dashboard stat tiles — mirrors `DetailStat` layout. */
export function StatSkeleton({ count = 4, className }: StatSkeletonProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-xl border border-border/70 bg-card p-4"
        >
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export type PageSkeletonProps = {
  className?: string;
};

/** Whole-screen placeholder: header block, stats, then a table. */
export function PageSkeleton({ className }: PageSkeletonProps) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <StatSkeleton />
      <TableSkeleton />
    </div>
  );
}
