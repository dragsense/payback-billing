import type { ReactNode } from "react";

export type DetailStatProps = {
  label: ReactNode;
  value: ReactNode;
  /** Optional secondary line under the value (e.g. plan price). */
  hint?: ReactNode;
};

/**
 * Small label/value tile used across detail pages (billing summaries,
 * collected totals, …) — extracted so business/client/staff detail sections
 * don't each re-declare the same box.
 */
export function DetailStat({ label, value, hint }: DetailStatProps) {
  return (
    <div className="rounded-xl border border-border/70 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      {hint != null ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
