import {
  createContext,
  useContext,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { History } from "lucide-react";
import { cn } from "~/lib/utils";
import { EmptyState } from "../empty-state";
import { Skeleton } from "~/components/ui/skeleton";

export type TimelineTone =
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "primary"
  | "neutral";

/**
 * - `card`    — large icon marker + bordered card per entry (activity feeds).
 * - `compact` — small dot on a rail + dense text rows (status histories).
 */
export type TimelineVariant = "card" | "compact";

const TONE_MARKER: Record<TimelineTone, string> = {
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  danger: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  info: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  primary: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  neutral: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const TONE_DOT: Record<TimelineTone, string> = {
  success: "bg-emerald-500",
  danger: "bg-rose-500",
  warning: "bg-amber-500",
  info: "bg-sky-500",
  primary: "bg-violet-500",
  neutral: "bg-slate-400",
};

/**
 * Keyword → tone for status strings from any module (`ACTIVE`, `paid`,
 * `SUSPENDED`, …). Features can pass an explicit `tone` instead.
 */
export function toneForStatus(status: string | null | undefined): TimelineTone {
  const s = (status ?? "").toLowerCase();
  if (/(active|paid|success|complete|resolved|approved|received|submitted|applied)/.test(s) && !s.includes("inactive")) {
    return "success";
  }
  if (/(cancel|fail|overdue|error|reject|delet|revers)/.test(s)) return "danger";
  if (/(suspend|pending|partial|pause|warn)/.test(s)) return "warning";
  if (/(creat|schedul|open|upgrad)/.test(s)) return "info";
  return "neutral";
}

const VariantContext = createContext<TimelineVariant>("card");

export type TimelineProps = {
  variant?: TimelineVariant;
  isPending?: boolean;
  /** Shown when not pending and there are no children. */
  emptyText?: ReactNode;
  isEmpty?: boolean;
  className?: string;
  children?: ReactNode;
};

/**
 * Vertical timeline shell. Place `TimelineItem`s inside.
 *
 * @example
 * <Timeline variant="compact" isPending={op.isPending} isEmpty={!rows.length} emptyText={t("…empty")}>
 *   {rows.map((r) => (
 *     <TimelineItem key={r.id} tone={toneForStatus(r.status)} title={r.status} time={formatDate(r.occurredAt)} />
 *   ))}
 * </Timeline>
 */
export function Timeline({
  variant = "card",
  isPending = false,
  emptyText,
  isEmpty = false,
  className,
  children,
}: TimelineProps) {
  if (isPending && isEmpty) {
    return <TimelineSkeleton variant={variant} />;
  }
  if (isEmpty) {
    return emptyText ? (
      <EmptyState icon={History} title={emptyText} bare={variant === "compact"} />
    ) : null;
  }

  return (
    <VariantContext.Provider value={variant}>
      <ol className={cn("relative flex flex-col", className)}>{children}</ol>
    </VariantContext.Provider>
  );
}

export type TimelineItemProps = {
  tone?: TimelineTone;
  /** Marker icon (card variant). Compact always uses a dot. */
  icon?: ComponentType<{ className?: string }>;
  title: ReactNode;
  /** Right side of the title row — badges, status. */
  aside?: ReactNode;
  /** Secondary line under the title (e.g. method · endpoint, source). */
  subtitle?: ReactNode;
  /** Timestamp text; `timeTitle` becomes its tooltip (exact date). */
  time?: ReactNode;
  timeTitle?: string;
  /** Extra footer content — meta chips, error text, date ranges. */
  children?: ReactNode;
  /** Makes the entry clickable (keyboard accessible). */
  onClick?: () => void;
  actionLabel?: string;
};

export function TimelineItem(props: TimelineItemProps) {
  const variant = useContext(VariantContext);
  return variant === "compact" ? (
    <CompactItem {...props} />
  ) : (
    <CardItem {...props} />
  );
}

function clickableProps(onClick?: () => void, label?: string) {
  if (!onClick) return {};
  return {
    role: "button" as const,
    tabIndex: 0,
    "aria-label": label,
    onClick,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    },
  };
}

function CardItem({
  tone = "neutral",
  icon: Icon = History,
  title,
  aside,
  subtitle,
  time,
  timeTitle,
  children,
  onClick,
  actionLabel,
}: TimelineItemProps) {
  return (
    <li className="group/tl relative flex gap-4 pb-6 last:pb-0">
      <span
        aria-hidden
        className="absolute top-10 bottom-0 left-5 w-px bg-border group-last/tl:hidden"
      />
      <div
        className={cn(
          "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full ring-4 ring-background",
          TONE_MARKER[tone],
        )}
      >
        <Icon className="size-5" />
      </div>

      <div
        {...clickableProps(onClick, actionLabel)}
        className={cn(
          "min-w-0 flex-1 rounded-xl border border-border bg-card p-3",
          onClick &&
            "cursor-pointer transition-colors hover:border-ring/50 hover:bg-muted/30 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{title}</p>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          {aside ? (
            <div className="flex shrink-0 items-center gap-2">{aside}</div>
          ) : null}
        </div>

        {time || children ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {time ? <span title={timeTitle}>{time}</span> : null}
            {children}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function CompactItem({
  tone = "neutral",
  title,
  aside,
  subtitle,
  time,
  timeTitle,
  children,
  onClick,
  actionLabel,
}: TimelineItemProps) {
  return (
    <li className="group/tl relative flex gap-3 pb-5 last:pb-0">
      <span
        aria-hidden
        className="absolute top-4 bottom-0 left-[5px] w-px bg-border group-last/tl:hidden"
      />
      <span
        aria-hidden
        className={cn(
          "relative z-10 mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-background",
          TONE_DOT[tone],
        )}
      />
      <div
        {...clickableProps(onClick, actionLabel)}
        className={cn(
          "min-w-0 flex-1",
          onClick && "cursor-pointer rounded-md hover:bg-muted/40",
        )}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{title}</span>
            {aside}
          </div>
          {time ? (
            <span className="shrink-0 text-xs text-muted-foreground" title={timeTitle}>
              {time}
            </span>
          ) : null}
        </div>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
        {children ? (
          <div className="mt-1 text-xs text-muted-foreground">{children}</div>
        ) : null}
      </div>
    </li>
  );
}

function TimelineSkeleton({ variant }: { variant: TimelineVariant }) {
  const marker = variant === "card" ? "size-10" : "mt-1 size-3";
  return (
    <div className="flex flex-col gap-5" aria-busy>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className={cn("shrink-0 rounded-full", marker)} />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
