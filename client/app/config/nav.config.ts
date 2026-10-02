import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  CreditCard,
  Files,
  Landmark,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Layers,
  Package,
  Palette,
  Receipt,
  Settings,
  ShieldCheck,
  UserCog,
  UserRound,
  Users,
  Contact,
  type LucideIcon,
} from "lucide-react";
import {
  ESubscriptionFeatures,
  EUserLevels,
  type IAuthUser,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";
import { getAppConfig } from "./app.config";
import {
  APP_ROUTES,
  ROUTE_ACCESS,
  ROUTE_FEATURE_ACCESS,
  buildLevelRoute,
} from "./routes.config";

export type NavItem = {
  titleKey: TranslationKey;
  url: string;
  icon?: LucideIcon;
  levels?: EUserLevels[];
  /** Business-plan feature required beyond level access (ignored for platform owner). */
  requiredFeature?: ESubscriptionFeatures;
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
          levels: ROUTE_ACCESS.BUSINESSES,
        },
        {
          titleKey: "nav.items.companies",
          url: APP_ROUTES.COMPANIES,
          icon: Landmark,
          levels: ROUTE_ACCESS.COMPANIES,
        },
        {
          titleKey: "nav.items.users",
          url: APP_ROUTES.USERS,
          icon: UserCog,
          levels: ROUTE_ACCESS.USERS,
        },
        {
          titleKey: "nav.items.clients",
          url: APP_ROUTES.CLIENTS,
          icon: Users,
          levels: ROUTE_ACCESS.CLIENTS,
        },
        {
          titleKey: "nav.items.staff",
          url: APP_ROUTES.STAFF,
          icon: Contact,
          levels: ROUTE_ACCESS.STAFF,
          requiredFeature: ROUTE_FEATURE_ACCESS.STAFF,
        },
        {
          titleKey: "nav.items.roles",
          url: APP_ROUTES.ROLES,
          icon: ShieldCheck,
          levels: ROUTE_ACCESS.ROLES,
          requiredFeature: ROUTE_FEATURE_ACCESS.ROLES,
        },
        {
          titleKey: "nav.items.subscriptions",
          url: APP_ROUTES.SUBSCRIPTIONS,
          icon: CreditCard,
          levels: ROUTE_ACCESS.SUBSCRIPTIONS,
        },
        {
          titleKey: "nav.items.products",
          url: APP_ROUTES.PRODUCTS,
          icon: Package,
          levels: ROUTE_ACCESS.PRODUCTS,
        },
        {
          titleKey: "nav.items.lookups",
          url: APP_ROUTES.LOOKUPS,
          icon: Library,
          levels: ROUTE_ACCESS.LOOKUPS,
        },
        {
          titleKey: "nav.items.billings",
          url: APP_ROUTES.BILLINGS,
          icon: Receipt,
          levels: ROUTE_ACCESS.BILLINGS,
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
          levels: ROUTE_ACCESS.SCHEDULES,
        },
        {
          titleKey: "nav.items.activityLogs",
          url: APP_ROUTES.ACTIVITY_LOGS,
          icon: Activity,
          levels: ROUTE_ACCESS.ACTIVITY_LOGS,
        },
        {
          titleKey: "nav.items.branding",
          url: APP_ROUTES.BRANDING,
          icon: Palette,
          levels: ROUTE_ACCESS.BRANDING,
        },
        {
          titleKey: "nav.items.tickets",
          url: APP_ROUTES.TICKETS,
          icon: LifeBuoy,
          levels: ROUTE_ACCESS.TICKETS,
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
  if (item.levels?.length && !item.levels.includes(user.level as EUserLevels)) {
    return false;
  }
  if (
    item.requiredFeature &&
    user.level === EUserLevels.ADMIN &&
    !user.subscriptionFeatures?.includes(item.requiredFeature)
  ) {
    return false;
  }
  return true;
}

/** Resolve an item's `url` to the signed-in user's own role prefix (external links untouched). */
function withLevelUrl(item: NavItem, level: EUserLevels): NavItem {
  return {
    ...item,
    url: item.external ? item.url : buildLevelRoute(level, item.url),
    children: item.children?.map((child) => withLevelUrl(child, level)),
  };
}

/** Sidebar nav filtered for the signed-in user. */
export function getNavItems(user: IAuthUser): NavItemGroup[] {
  const level = user.level as EUserLevels;
  return buildNavItems()
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => allowedForUser(item, user))
        .map((item) => withLevelUrl(item, level)),
    }))
    .filter((group) => group.items.length > 0);
}

/** Header UserMenu account links. */
export function getAccountNavItems(user?: IAuthUser | null): NavItem[] {
  const items: NavItem[] = [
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
  if (!user) return items;
  const level = user.level as EUserLevels;
  return items.map((item) => withLevelUrl(item, level));
}
