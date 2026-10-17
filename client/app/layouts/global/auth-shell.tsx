import type { ReactNode } from "react";
import { Link, Outlet } from "react-router";
import {
  BrandLogo,
  LanguageToggle,
  SupportContact,
  ThemeToggle,
  useBrandName,
} from "~/components/layout-ui";
import { ROOT_ROUTE } from "~/config";
import { useI18n } from "~/hooks";
import { hostBusinessLabel } from "~/lib/host-brand";
import { cn } from "~/lib/utils";
import { AppFooter } from "./footer";

export type AuthShellProps = {
  children: ReactNode;
  className?: string;
};

/** Centered auth column — login / OTP routes. */
export function AuthShell({ children, className }: AuthShellProps) {
  // Null for a moment on a first visit, until the host's brand is known.
  const name = useBrandName();
  const year = new Date().getFullYear();
  const { t } = useI18n();

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col", className)}>
      <div className="absolute end-4 top-4 z-10 flex items-center gap-1">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 py-10">
        <div className="mb-8 text-center">
          <Link
            to={ROOT_ROUTE}
            className="inline-flex flex-col items-center gap-3"
          >
            <BrandLogo
              width={56}
              height={66}
              className="h-14 w-auto object-contain"
            />
            <span className="font-heading text-2xl font-semibold tracking-tight">
              {name ?? " "}
            </span>
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("auth.signInContinue")}
          </p>
        </div>
        <div className="w-full max-w-md">{children}</div>
        {/* Platform host only — a business portal (subdomain or custom domain) is its own brand. */}
        {hostBusinessLabel() === null ? (
          <SupportContact className="mt-6 justify-center" />
        ) : null}
      </div>
      {name ? (
        <AppFooter className="px-6 py-4">
          <p className="text-center text-xs text-muted-foreground">
            {t("app.copyright", { year, name })}
          </p>
        </AppFooter>
      ) : null}
    </div>
  );
}

export default function AuthShellLayout() {
  return (
    <AuthShell>
      <Outlet />
    </AuthShell>
  );
}
