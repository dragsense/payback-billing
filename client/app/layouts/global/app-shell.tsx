import type { ReactNode } from "react";
import { Link, Outlet } from "react-router";
import type { IAuthUser } from "@payback-billing/contracts";
import { ThemeToggle } from "~/components/layout-ui/theme-toggle";
import { Button } from "~/components/ui/button";
import { APP_ROUTES, getAppConfig } from "~/config";
import { useLogout, useSession } from "~/features/auth";
import { cn } from "~/lib/utils";

export type AppShellProps = {
  user: IAuthUser;
  children: ReactNode;
  className?: string;
};

/** Authenticated shell — top bar + scrollable main. */
export function AppShell({ user, children, className }: AppShellProps) {
  const { logout, isLoading } = useLogout();
  const app = getAppConfig();

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col overflow-hidden", className)}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-card/80 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-card/70 sm:px-6">
        <Link
          to={APP_ROUTES.HOME}
          className="flex min-w-0 items-center gap-2.5"
        >
          <img
            src={app.logoMark}
            alt=""
            width={32}
            height={38}
            className="h-8 w-auto shrink-0 object-contain"
            decoding="async"
          />
          <span className="truncate font-heading font-semibold tracking-tight">
            {app.name}
          </span>
        </Link>
        <div className="flex min-w-0 items-center gap-2 text-sm sm:gap-3">
          <span className="hidden truncate text-muted-foreground sm:inline">
            {user.firstName} {user.lastName}
          </span>
          <ThemeToggle />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={() => void logout()}
          >
            {isLoading ? "Signing out…" : "Log out"}
          </Button>
        </div>
      </header>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-auto p-4 sm:p-6">
        {children}
      </main>
    </div>
  );
}

export default function AppShellLayout() {
  const session = useSession();

  if (!session) {
    return null;
  }

  return (
    <AppShell user={session.user}>
      <Outlet />
    </AppShell>
  );
}
