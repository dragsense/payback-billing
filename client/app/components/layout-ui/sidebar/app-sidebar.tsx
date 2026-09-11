import { Link, useLocation } from "react-router";
import { LogOutIcon } from "lucide-react";
import type { EUserLevels, IAuthUser } from "@payback-billing/contracts";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "~/components/ui/sidebar";
import { APP_ROUTES, buildLevelRoute, getAppConfig, getNavItems } from "~/config";
import { useLogout } from "~/features/auth/hooks";
import { useI18n } from "~/hooks";

/** A business portal's own branding (from `portal-bootstrap`) — overrides the app's. */
export type SidebarBranding = {
  title?: string | null;
  subtitle?: string | null;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
};

export type AppSidebarProps = {
  user: IAuthUser;
  branding?: SidebarBranding;
};

/** Sidebar with nav groups + account footer (name, email, logout — no level). */
export function AppSidebar({ user, branding }: AppSidebarProps) {
  const location = useLocation();
  const navGroups = getNavItems(user);
  const app = getAppConfig();
  const { logout, isLoading } = useLogout();
  const { t, sidebarSide } = useI18n();
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const initials =
    `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  return (
    <Sidebar collapsible="icon" side={sidebarSide}>
      <SidebarHeader className="px-3 py-3">
        <Link
          to={buildLevelRoute(user.level as EUserLevels, APP_ROUTES.DASHBOARD)}
          className="flex items-center gap-3 rounded-lg outline-none ring-sidebar-ring focus-visible:ring-2 group-data-[collapsible=icon]:justify-center"
        >
          <img
            src={branding?.logoLightUrl ?? app.logoMark}
            alt={branding?.title ?? app.name}
            width={108}
            height={128}
            decoding="async"
            className={`h-11 w-auto max-w-none shrink-0 object-contain object-center group-data-[collapsible=icon]:h-8 ${branding?.logoDarkUrl ? "dark:hidden" : ""}`}
          />
          {branding?.logoDarkUrl ? (
            <img
              src={branding.logoDarkUrl}
              alt={branding.title ?? app.name}
              width={108}
              height={128}
              decoding="async"
              className="hidden h-11 w-auto max-w-none shrink-0 object-contain object-center group-data-[collapsible=icon]:h-8 dark:block"
            />
          ) : null}
          <div className="grid min-w-0 flex-1 text-start text-sm leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate font-semibold">{branding?.title ?? app.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {branding?.subtitle ?? t("app.tagline")}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.groupTitleKey}>
            <SidebarGroupLabel>{t(group.groupTitleKey)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const label = t(item.titleKey);
                  const isActive =
                    !item.external &&
                    (location.pathname === item.url ||
                      location.pathname.startsWith(`${item.url}/`));
                  return (
                    <SidebarMenuItem key={`${item.titleKey}-${item.url}`}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={label}
                      >
                        {item.external ? (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {Icon ? <Icon /> : null}
                            <span>{label}</span>
                          </a>
                        ) : (
                          <Link to={item.url}>
                            {Icon ? <Icon /> : null}
                            <span>{label}</span>
                          </Link>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-1.5 group-data-[collapsible=icon]:justify-center">
          <Avatar className="size-8 rounded-lg">
            <AvatarFallback className="rounded-lg text-xs">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-sm font-medium leading-tight">
              {fullName}
            </div>
            <div className="truncate text-xs text-muted-foreground leading-tight">
              {user.email}
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="cursor-pointer size-8 shrink-0 group-data-[collapsible=icon]:hidden"
            disabled={isLoading}
            onClick={() => void logout()}
            aria-label={t("auth.logOut")}
          >
            <LogOutIcon className="size-4" />
          </Button>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
