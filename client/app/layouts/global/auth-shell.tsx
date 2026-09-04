import type { ReactNode } from "react";
import { Link, Outlet } from "react-router";
import { ThemeToggle } from "~/components/layout-ui/theme-toggle";
import { getAppConfig, ROOT_ROUTE } from "~/config";
import { cn } from "~/lib/utils";
import { AppFooter } from "./footer";

export type AuthShellProps = {
  children: ReactNode;
  className?: string;
};

/** Centered auth column — login / OTP routes. */
export function AuthShell({ children, className }: AuthShellProps) {
  const app = getAppConfig();
  const year = new Date().getFullYear();

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col", className)}>
      <div className="absolute end-4 top-4 z-10">
        <ThemeToggle />
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 py-10">
        <div className="mb-8 text-center">
          <Link
            to={ROOT_ROUTE}
            className="inline-flex flex-col items-center gap-3"
          >
            <img
              src={app.logoMark}
              alt=""
              width={56}
              height={66}
              className="h-14 w-auto object-contain"
              decoding="async"
            />
            <span className="font-heading text-2xl font-semibold tracking-tight">
              {app.name}
            </span>
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to continue
          </p>
        </div>
        <div className="w-full max-w-md">{children}</div>
      </div>
      <AppFooter className="px-6 py-4">
        <p className="text-center text-xs text-muted-foreground">
          © {year} {app.name}. All rights reserved.
        </p>
      </AppFooter>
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
