import { useState } from "react";
import { Link, useLocation } from "react-router";
import { ChevronDown, LogOutIcon } from "lucide-react";
import { EUserLevels, type IAuthUser } from "@payback-billing/contracts";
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "~/components/ui/sidebar";
import {
  APP_ROUTES,
  buildLevelRoute,
  getNavItems,
  type NavItem,
} from "~/config";
import { useLogout } from "~/features/auth/hooks";
import { useHostBrand } from "~/lib/host-brand";
import { useI18n } from "~/hooks";
import { useNavigationFlags } from "~/layouts/navigation/use-navigation-flags";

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
  const flags = useNavigationFlags();
  const navGroups = getNavItems(user, flags);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "nav.groups.salesOperations": true,
    "nav.groups.purchasing": true,
    "nav.groups.inventory": true,
  });
  const toggleGroup = (key: string) =>
    setOpenGroups((open) => ({ ...open, [key]: !open[key] }));
  // The host decides: a business host never shows the app's own brand.
  const host = useHostBrand();
  const brandTitle = branding?.title?.trim() || host.title;
  const lightLogo =
    branding?.logoLightUrl ?? branding?.logoDarkUrl ?? host.logoLightUrl;
  const darkLogo = branding?.logoDarkUrl ?? host.logoDarkUrl;
  const [failedLogos, setFailedLogos] = useState<string[]>([]);
  const availableLightLogo =
    lightLogo && !failedLogos.includes(lightLogo) ? lightLogo : null;
  const availableDarkLogo =
    darkLogo && !failedLogos.includes(darkLogo) ? darkLogo : null;
  const brandInitial = brandTitle.trim().charAt(0).toUpperCase() || host.initial;
  const { logout, isLoading } = useLogout();
  const { t, sidebarSide } = useI18n();
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const initials =
    `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  const renderItem = (item: NavItem, nested = false) => {
    const Icon = item.icon;
    const label = t(item.titleKey);
    const isActive =
      !item.external &&
      (location.pathname === item.url ||
        location.pathname.startsWith(`${item.url}/`));
    const link = item.external ? (
      <a href={item.url} target="_blank" rel="noreferrer">
        {Icon ? <Icon /> : null}
        <span>{label}</span>
      </a>
    ) : (
      <Link to={item.url}>
        {Icon ? <Icon /> : null}
        <span>{label}</span>
      </Link>
    );

    if (nested) {
      return (
        <SidebarMenuSubItem key={`${item.titleKey}-${item.url}`}>
          <SidebarMenuSubButton asChild isActive={isActive}>
            {link}
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      );
    }

    return (
      <SidebarMenuItem key={`${item.titleKey}-${item.url}`}>
        <SidebarMenuButton asChild isActive={isActive} tooltip={label}>
          {link}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="icon" side={sidebarSide}>
      <SidebarHeader className="px-3 py-3">
        <Link
          to={buildLevelRoute(user.level as EUserLevels, APP_ROUTES.DASHBOARD)}
          aria-label={brandTitle ?? t("dashboard.title")}
          className="flex items-center gap-3 rounded-lg outline-none ring-sidebar-ring focus-visible:ring-2 group-data-[collapsible=icon]:justify-center"
        >
          {availableLightLogo ? (
            <img
              src={availableLightLogo}
              alt={brandTitle ?? ""}
              width={108}
              height={128}
              decoding="async"
              onError={() =>
                setFailedLogos((failed) =>
                  failed.includes(availableLightLogo)
                    ? failed
                    : [...failed, availableLightLogo],
                )
              }
              className={`h-8 w-auto max-w-none shrink-0 object-contain object-center group-data-[collapsible=icon]:h-6 ${availableDarkLogo ? "dark:hidden" : ""}`}
            />
          ) : null}
          {availableDarkLogo ? (
            <img
              src={availableDarkLogo}
              alt={brandTitle ?? ""}
              width={108}
              height={128}
              decoding="async"
              onError={() =>
                setFailedLogos((failed) =>
                  failed.includes(availableDarkLogo)
                    ? failed
                    : [...failed, availableDarkLogo],
                )
              }
              className="hidden h-8 w-auto max-w-none shrink-0 object-contain object-center group-data-[collapsible=icon]:h-6 dark:block"
            />
          ) : null}
          {!availableLightLogo && !availableDarkLogo && brandInitial ? (
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground group-data-[collapsible=icon]:size-6 group-data-[collapsible=icon]:text-xs"
            >
              {brandInitial}
            </span>
          ) : null}
          {brandTitle ? (
            <div className="grid min-w-0 flex-1 text-start text-sm leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate font-semibold">{brandTitle}</span>
              
                <span className="truncate text-xs text-muted-foreground">
                  {t("app.tagline")}
                </span>
              
            </div>
          ) : null}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {navGroups.map((group) => {
          return (
            <SidebarGroup key={group.groupTitleKey}>
              <SidebarGroupLabel>{t(group.groupTitleKey)}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => renderItem(item))}
                  {group.groups?.map((nestedGroup) => {
                    const nestedIsOpen =
                      openGroups[nestedGroup.groupTitleKey] ?? false;
                    return (
                      <SidebarMenuItem key={nestedGroup.groupTitleKey}>
                        <SidebarMenuButton
                          type="button"
                          aria-expanded={nestedIsOpen}
                          onClick={() =>
                            toggleGroup(nestedGroup.groupTitleKey)
                          }
                        >
                          <span>{t(nestedGroup.groupTitleKey)}</span>
                          <ChevronDown
                            className={`ms-auto transition-transform ${nestedIsOpen ? "rotate-180" : ""}`}
                          />
                        </SidebarMenuButton>
                        {nestedIsOpen && nestedGroup.items.length > 0 ? (
                          <SidebarMenuSub>
                            {nestedGroup.items.map((item) =>
                              renderItem(item, true),
                            )}
                          </SidebarMenuSub>
                        ) : null}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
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
