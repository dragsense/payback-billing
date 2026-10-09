import { EBillingStatus } from "@payback-billing/contracts";
import { BILLING_STATUS_KEYS } from "~/features/billings/format";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";

/**
 * Chart colours, light and dark — put on a dashboard's root element. Series:
 * billed / collected. Status colours are reserved for billing state and always
 * sit beside a text label.
 */
export const VIZ_VARS = cn(
  "[--viz-billed:#2a78d6] dark:[--viz-billed:#3987e5]",
  "[--viz-collected:#1baf7a] dark:[--viz-collected:#199e70]",
  "[--viz-good:#0ca30c] [--viz-warning:#fab219] [--viz-serious:#ec835a] [--viz-critical:#d03b3b]",
  "[--viz-refunded:#4a3aa7] dark:[--viz-refunded:#9085e9]",
  "[--viz-neutral:#8a8985]",
);

/** Fixed order and colour per status, so a status never changes colour. */
const STATUS_MIX: ReadonlyArray<{ status: EBillingStatus; color: string }> = [
  { status: EBillingStatus.PAID, color: "var(--viz-good)" },
  { status: EBillingStatus.PARTIALLY_PAID, color: "var(--viz-billed)" },
  { status: EBillingStatus.PENDING, color: "var(--viz-warning)" },
  { status: EBillingStatus.OVERDUE, color: "var(--viz-critical)" },
  { status: EBillingStatus.FAILED, color: "var(--viz-serious)" },
  { status: EBillingStatus.REFUNDED, color: "var(--viz-refunded)" },
  { status: EBillingStatus.CANCELLED, color: "var(--viz-neutral)" },
];

/** A thin progress bar; `value` is a percentage (0–100). */
export function Meter({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full transition-[width]"
        style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          backgroundColor: color,
        }}
      />
    </div>
  );
}

/** Billings by status: one stacked bar, then each status with its count and share. */
export function BillingStatusMix({
  rows,
  emptyText,
}: {
  rows: ReadonlyArray<{ status: string; count: number }>;
  emptyText: string;
}) {
  const { t } = useI18n();
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const shown = STATUS_MIX.map((entry) => ({
    ...entry,
    count: rows.find((row) => row.status === entry.status)?.count ?? 0,
  })).filter((row) => row.count > 0);

  if (shown.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {shown.map((row) => (
          <div
            key={row.status}
            className="h-full min-w-1"
            style={{
              flexGrow: row.count,
              flexBasis: 0,
              backgroundColor: row.color,
            }}
          />
        ))}
      </div>
      <ul className="space-y-2">
        {shown.map((row) => (
          <li
            key={row.status}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span className="flex items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: row.color }}
              />
              {t(BILLING_STATUS_KEYS[row.status])}
            </span>
            <span className="tabular-nums text-muted-foreground">
              <span className="font-medium text-foreground">{row.count}</span>{" "}
              · {total > 0 ? ((row.count / total) * 100).toFixed(0) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
