import type { ComponentType, ReactNode } from "react";
import { cn } from "~/lib/utils";

/** Tinted icon chips for the white cards. */
const CHIPS = {
  blue: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  red: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  teal: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
  /** No colour of its own — for rows where the figures should stay quiet. */
  neutral: "bg-primary/10 text-primary",
} as const;

/** Soft washes for the gradient cards. */
const GRADIENTS = {
  blue: "from-sky-500/15",
  green: "from-emerald-500/15",
  amber: "from-amber-500/15",
  red: "from-rose-500/15",
  violet: "from-violet-500/15",
  teal: "from-teal-500/15",
  neutral: "from-muted",
} as const;

export type StatCardTone = keyof typeof CHIPS;

export type StatCardProps = {
  /** Lucide icon component (passed, not rendered, by the caller). */
  icon: ComponentType<{ className?: string }>;
  tone: StatCardTone;
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  /**
   * `plain` — white card, tinted icon chip. `gradient` — soft colour wash,
   * muted icon in the corner. Default `gradient`.
   */
  variant?: "plain" | "gradient";
  /** `lead` is the one headline figure of a page: bigger value, more room. */
  size?: "default" | "lead";
  /** Extra content under the figures (e.g. a progress bar). */
  children?: ReactNode;
  className?: string;
};

/**
 * The dashboard KPI card. Every dashboard builds its stat rows from this one
 * component, so the same kind of card looks the same on every page.
 *
 * @example
 * <StatCard icon={Users} tone="teal" label="Clients" value={42} />
 * <StatCard variant="plain" size="lead" icon={Wallet} tone="green"
 *   label="Collected" value="$1,200" hint="of $2,000 billed" />
 */
export function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  hint,
  variant = "gradient",
  size = "default",
  children,
  className,
}: StatCardProps) {
  const lead = size === "lead";
  const plain = variant === "plain";

  const text = (
    <div className="min-w-0 flex-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div
        className={cn(
          "mt-1 font-heading font-semibold tracking-tight [&>*]:truncate",
          lead ? "text-3xl" : "truncate text-2xl",
        )}
      >
        {value}
      </div>
      {hint != null ? (
        <p
          className={cn(
            "mt-1 truncate text-muted-foreground",
            lead ? "text-sm" : "text-xs",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );

  const icon = plain ? (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg",
        lead ? "size-10" : "size-9",
        CHIPS[tone],
      )}
    >
      <Icon className={lead ? "size-5" : "size-4.5"} />
    </span>
  ) : (
    <Icon className="size-5 shrink-0 text-muted-foreground/80" />
  );

  return (
    <div
      className={cn(
        "rounded-xl shadow-sm",
        lead ? "p-5" : "p-4",
        // White cards carry no border — a hairline ring and the shadow are enough.
        plain
          ? "bg-card ring-1 ring-foreground/5"
          : cn("border bg-gradient-to-br to-transparent", GRADIENTS[tone]),
        className,
      )}
    >
      {/* Small white cards lead with the chip; every other card ends with the icon. */}
      <div className="flex items-start gap-3">
        {plain && !lead ? icon : null}
        {text}
        {plain && !lead ? null : icon}
      </div>
      {children != null ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
