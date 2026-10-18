import { usePortalBootstrap } from "~/features/customization";
import type { ReactNode } from "react";
import { Outlet } from "react-router";
import type { IAuthUser } from "@payback-billing/contracts";
import { AppSidebar } from "~/components/layout-ui/sidebar";
import { LanguageToggle, ThemeToggle } from "~/components/layout-ui";
import { Separator } from "~/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "~/components/ui/sidebar";
import { useIdleLogout, useSession } from "~/features/auth";
import { globalSearchOps } from "~/features/global-search";
import {
  NotificationBell,
  notificationsBellOps,
  useWebPushSync,
} from "~/features/notifications";
import { SettingsPrefsSync, useSettingsState } from "~/features/settings";
import { useI18n } from "~/hooks";
import { GlobalHeader, UserMenu } from "~/layouts/global/header";
import { GlobalSearch } from "~/layouts/global/global-search";
import { OpsProvider } from "~/ops";
import { cn } from "~/lib/utils";
import { useHostBrand } from "~/lib/host-brand";

export type AppShellProps = {
  user: IAuthUser;
  children: ReactNode;
  className?: string;
};

export function AppShell({ user, children, className }: AppShellProps) {
  const year = new Date().getFullYear();
  const { t } = useI18n();
  const portal = usePortalBootstrap();
  const host = useHostBrand();
  const footerName = portal?.title?.trim() || host.title;
  useIdleLogout();
  const settings = useSettingsState();
  // Only once the saved settings are in — the defaults say push is on.
  useWebPushSync(settings.data ? settings.preferences.notifications.pushEnabled : false);

  return (
    <>
      <SettingsPrefsSync />
      <OpsProvider store={globalSearchOps} />
      <SidebarProvider className="min-h-0 flex-1 overflow-hidden">
        <AppSidebar
          user={user}
          branding={{
            title: portal?.title,
            logoLightUrl: portal?.logoLight?.url,
            logoDarkUrl: portal?.logoDark?.url,
          }}
        />
        <SidebarInset
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-hidden",
            className,
          )}
        >
          <GlobalHeader
            className="sticky top-0 z-20 shrink-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
            start={
              <>
                <SidebarTrigger />
                <Separator orientation="vertical" className="me-2 h-4" />
              </>
            }
            actions={
              <>
                <GlobalSearch />
                {/* The bell brings its own ops — nothing global to mount. */}
                <OpsProvider store={notificationsBellOps}>
                  {({ store }) => <NotificationBell store={store} />}
                </OpsProvider>
                <LanguageToggle />
                <ThemeToggle />
                <UserMenu user={user} />
              </>
            }
          />
          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-auto p-4 sm:p-6">
            {children}
          </main>
          {footerName ? (
            <footer className="shrink-0 border-t border-border/60 px-4 py-3 text-center text-xs text-muted-foreground sm:px-6">
              {t("app.copyright", { year, name: footerName })}
            </footer>
          ) : null}
        </SidebarInset>
      </SidebarProvider>
    </>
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
