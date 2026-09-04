import { getSiteConfig } from "@/config";
import { cn } from "@/lib/utils";

export type SiteFooterProps = {
  className?: string;
};

export function SiteFooter({ className }: SiteFooterProps) {
  const { name } = getSiteConfig();
  const year = new Date().getFullYear();

  return (
    <footer className={cn("site-footer", className)}>
      <p>
        © {year} {name}. All rights reserved.
      </p>
    </footer>
  );
}

export const GlobalFooter = SiteFooter;
export type GlobalFooterProps = SiteFooterProps;
