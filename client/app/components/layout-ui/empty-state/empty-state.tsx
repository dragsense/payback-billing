import type { ComponentType, ReactNode } from "react";
import { cn } from "~/lib/utils";

export type EmptyStateProps = {
  /** Lucide icon component (passed, not rendered, by the caller). */
  icon?: ComponentType<{ className?: string }>;
  title: ReactNode;
  description?: ReactNode;
  /** Primary action, e.g. a "Create" button. */
  action?: ReactNode;
  /** Drop the border/background — for use inside an already-bordered box. */
  bare?: boolean;
  className?: string;
};

/**
 * "Nothing here yet" surface for lists, sections and search results.
 *
 * @example
 * <EmptyState
 *   icon={PackageIcon}
 *   title={t("products.empty")}
 *   description={t("products.emptyHint")}
 *   action={<Button onClick={create.open}>{t("products.create.submit")}</Button>}
 * />
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  bare = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        !bare && "rounded-xl border border-dashed border-border/70 bg-muted/20",
        className,
      )}
    >
      {Icon ? (
        <div className="rounded-full bg-muted p-3">
          <Icon className="size-6 text-muted-foreground" />
        </div>
      ) : null}
      <div className="space-y-1">
        <p className="text-sm font-medium">{title}</p>
        {description ? (
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
