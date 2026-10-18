import type { ReactNode } from "react";
import { Timeline, TimelineItem, toneForStatus, type TimelineVariant } from "./timeline";

/** Shape shared by every `*_history` table (billing, business/client subscription). */
export type HistoryEntry = {
  id: string;
  /** Subscription history keeps a status per line; billing history an `action`. */
  status?: string | null;
  action?: string | null;
  source?: string | null;
  message?: string | null;
  occurredAt?: string | Date | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  createdAt?: string | Date | null;
  metadata?: Record<string, unknown> | null;
};

type DateInput = string | Date;

export type HistoryTimelineProps = {
  items: HistoryEntry[];
  isPending?: boolean;
  emptyText?: ReactNode;
  /** Pass the app's formatter (`useDateFormat().formatDate`) — keeps layout-ui feature-free. */
  formatDate: (value: DateInput) => string;
  /** Action or status → label (translate / prettify). Defaults to `ACTIVE` → `Active`. */
  statusLabel?: (status: string) => ReactNode;
  variant?: TimelineVariant;
  /** Extra lines under an entry (e.g. a payment's amount and method), from its `metadata`. */
  details?: (entry: HistoryEntry) => ReactNode;
};

const prettify = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/**
 * Status history as a timeline: status (toned), when, source, message and the
 * covered period. One component for every history list in the app.
 */
export function HistoryTimeline({
  items,
  isPending = false,
  emptyText,
  formatDate,
  statusLabel = prettify,
  variant = "compact",
  details,
}: HistoryTimelineProps) {
  return (
    <Timeline
      variant={variant}
      isPending={isPending}
      isEmpty={items.length === 0}
      emptyText={emptyText}
    >
      {items.map((entry) => {
        const when = entry.occurredAt ?? entry.createdAt ?? entry.startDate;
        const label = entry.action ?? entry.status ?? "";
        const extra = details?.(entry);
        const period =
          entry.startDate != null
            ? `${formatDate(entry.startDate)} → ${entry.endDate ? formatDate(entry.endDate) : "…"}`
            : null;
        return (
          <TimelineItem
            key={entry.id}
            tone={toneForStatus(label)}
            title={statusLabel(label)}
            time={when ? formatDate(when) : undefined}
            subtitle={entry.source ? <code className="font-mono">{entry.source}</code> : undefined}
          >
            {entry.message || period || extra ? (
              <div className="grid gap-0.5">
                {entry.message ? <span className="text-foreground/80">{entry.message}</span> : null}
                {period ? <span>{period}</span> : null}
                {extra}
              </div>
            ) : null}
          </TimelineItem>
        );
      })}
    </Timeline>
  );
}
