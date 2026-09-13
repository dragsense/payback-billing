import type { ReactNode } from "react";
import { Badge } from "~/components/ui/badge";
import { cn } from "~/lib/utils";

export type DetailFieldProps = {
  label: ReactNode;
  value?: ReactNode;
  /** Shown when `value` is null / undefined / empty string. */
  empty?: ReactNode;
  className?: string;
  valueClassName?: string;
};

/**
 * One read-only field on a detail page — the label on top, the value below.
 * Lay several out with a plain grid (`grid gap-3 sm:grid-cols-2`).
 */
export function DetailField({
  label,
  value,
  empty = "—",
  className,
  valueClassName,
}: DetailFieldProps) {
  const isEmpty = value === null || value === undefined || value === "";
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div
        className={cn(
          "text-sm break-words",
          isEmpty && "text-muted-foreground",
          valueClassName,
        )}
      >
        {isEmpty ? empty : value}
      </div>
    </div>
  );
}

export type DetailBooleanProps = {
  value: boolean;
  trueLabel: ReactNode;
  falseLabel: ReactNode;
};

/** Boolean value as a status pill with a coloured dot. */
export function DetailBoolean({ value, trueLabel, falseLabel }: DetailBooleanProps) {
  return (
    <Badge variant={value ? "default" : "secondary"} className="gap-1.5">
      <span
        className={cn(
          "size-1.5 rounded-full",
          value ? "bg-emerald-400" : "bg-muted-foreground/60",
        )}
      />
      {value ? trueLabel : falseLabel}
    </Badge>
  );
}
