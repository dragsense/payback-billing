import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

export type TableShellProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Bordered surface every table version sits in.
 *
 * Only the chrome — no header, body or state handling. Table versions
 * compose it so a border/radius change lands app-wide in one place.
 */
export function TableShell({ children, className }: TableShellProps) {
  return (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-xl border border-border/70",
        className,
      )}
    >
      {children}
    </div>
  );
}
