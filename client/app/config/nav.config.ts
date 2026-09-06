import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  CreditCard,
  Files,
  LayoutDashboard,
  Library,
  Layers,
  Receipt,
  Settings,
  UserRound,
  Users,
  Contact,
  type LucideIcon,
} from "lucide-react";
import { EUserLevels, type IAuthUser } from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";
import { getAppConfig } from "./app.config";
import { APP_ROUTES } from "./routes.config";

export type NavItem = {
  titleKey: TranslationKey;
  url: string;
  icon?: LucideIcon;
  levels?: EUserLevels[];
  /** Open in a new tab (e.g. Bull Board). */
  external?: boolean;
  children?: NavItem[];
};

export type NavItemGroup = {
  groupTitleKey: TranslationKey;
  items: NavItem[];
};

function buildNavItems(): NavItemGroup[] {
  const { queuesUrl } = getAppConfig();
  return [
    {
      groupTitleKey: "nav.groups.overview",
      items: [
        {
          titleKey: "nav.items.dashboard",
          url: APP_ROUTES.DASHBOARD,
          icon: LayoutDashboard,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.business",
      items: [
        {
          titleKey: "nav.items.businesses",
          url: APP_ROUTES.BUSINESSES,
          icon: Building2,
          levels: [EUserLevels.PLATFORM_OWNER],
        },
        {
          titleKey: "nav.items.clients",
          url: APP_ROUTES.CLIENTS,
          icon: Users,
          levels: [
            EUserLevels.SUPER_ADMIN,
            EUserLevels.ADMIN,
            EUserLevels.STAFF,
          ],
        },
        {
          titleKey: "nav.items.staff",
          url: APP_ROUTES.STAFF,
          icon: Contact,
          levels: [EUserLevels.SUPER_ADMIN, EUserLevels.ADMIN],
        },
        {
          titleKey: "nav.items.subscriptions",
          url: APP_ROUTES.SUBSCRIPTIONS,
          icon: CreditCard,
          levels: [
            EUserLevels.PLATFORM_OWNER,
            EUserLevels.SUPER_ADMIN,
            EUserLevels.ADMIN,
            EUserLevels.STAFF,
          ],
        },
        {
          titleKey: "nav.items.lookups",
          url: APP_ROUTES.LOOKUPS,
          icon: Library,
          levels: [
            EUserLevels.PLATFORM_OWNER,
            EUserLevels.SUPER_ADMIN,
            EUserLevels.ADMIN,
            EUserLevels.STAFF,
          ],
        },
        {
          titleKey: "nav.items.billings",
          url: APP_ROUTES.BILLINGS,
          icon: Receipt,
          levels: [
            EUserLevels.SUPER_ADMIN,
            EUserLevels.ADMIN,
            EUserLevels.STAFF,
          ],
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.operations",
      items: [
        {
          titleKey: "nav.items.schedules",
          url: APP_ROUTES.SCHEDULES,
          icon: CalendarClock,
          levels: [
            EUserLevels.PLATFORM_OWNER,
            EUserLevels.SUPER_ADMIN,
            EUserLevels.ADMIN,
          ],
        },
        {
          titleKey: "nav.items.activityLogs",
          url: APP_ROUTES.ACTIVITY_LOGS,
          icon: Activity,
          levels: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN],
        },
        {
          titleKey: "nav.items.files",
          url: APP_ROUTES.FILES,
          icon: Files,
        },
        {
          titleKey: "nav.items.queues",
          url: queuesUrl,
          icon: Layers,
          external: true,
          levels: [EUserLevels.PLATFORM_OWNER],
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.account",
      items: [
        {
          titleKey: "nav.items.notifications",
          url: APP_ROUTES.NOTIFICATIONS,
          icon: Bell,
        },
        {
          titleKey: "nav.items.account",
          url: APP_ROUTES.ACCOUNT,
          icon: UserRound,
        },
        {
          titleKey: "nav.items.settings",
          url: APP_ROUTES.SETTINGS,
          icon: Settings,
        },
      ],
    },
  ];
}

function allowedForUser(item: NavItem, user: IAuthUser): boolean {
  if (!item.levels?.length) return true;
  return item.levels.includes(user.level as EUserLevels);
}

/** Sidebar nav filtered for the signed-in user. */
export function getNavItems(user: IAuthUser): NavItemGroup[] {
  return buildNavItems()
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => allowedForUser(item, user)),
    }))
    .filter((group) => group.items.length > 0);
}

/** Header UserMenu account links. */
export function getAccountNavItems(_user?: IAuthUser | null): NavItem[] {
  return [
    {
      titleKey: "nav.items.account",
      url: APP_ROUTES.ACCOUNT,
      icon: UserRound,
    },
    {
      titleKey: "nav.items.settings",
      url: APP_ROUTES.SETTINGS,
      icon: Settings,
    },
  ];
}
