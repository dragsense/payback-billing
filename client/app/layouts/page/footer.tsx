import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

export type StackFooterProps = {
  children: ReactNode;
  className?: string;
};

export function StackFooter({ children, className }: StackFooterProps) {
  return (
    <footer
      className={cn(
        "mt-auto border-t border-border/60 pt-4 text-sm text-muted-foreground",
        className,
      )}
    >
      {children}
    </footer>
  );
}

export const PageFooter = StackFooter;
export type PageFooterProps = StackFooterProps;
