import {
  Activity,
  Bell,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  Contact,
  CreditCard,
  Files,
  KeyRound,
  Landmark,
  Layers,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingBag,
  UserCog,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  ESubscriptionFeatures,
  EUserLevels,
  resolveInventorySettings,
  resolveSalesSettings,
  type IAuthUser,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";
import { getAppConfig } from "./app.config";
import {
  getHubSections,
  usesHubs,
  type HubFlags,
  type HubId,
} from "./hubs.config";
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
  /**
   * A hub: shown to a business's admin and staff when it has a section for
   * them. Its sections are its `children` — a submenu that opens under it.
   */
  hub?: HubId;
  /**
   * A page that is a hub section for a business — left out of its sidebar,
   * where the hub's own link stands for it. Everyone else still gets it here.
   */
  inHub?: boolean;
  /** The switches this link needs on. Left out, it is always offered. */
  when?: (flags: HubFlags) => boolean;
  children?: NavItem[];
};

export type NavItemGroup = {
  groupTitleKey: TranslationKey;
  items: NavItem[];
};

/**
 * Sidebar groups, in the order they are read:
 *
 *  - overview — the dashboard
 *  - business — the businesses and the plans sold
 *  - sales    — invoices and companies, for whoever has no hubs (the
 *               platform, a business owner, a client)
 *  - operations — a business's three hubs: sales, purchasing and stock. Each
 *                 is one entry that opens a submenu of its pages, offered by
 *                 what the business has switched on (see `hubs.config`)
 *  - reports  — the report pages, which stay pages of their own
 *  - people   — every login: users, staff and their roles
 *  - system   — reference data, background work, logs, files and support
 *  - account  — the signed-in user's own pages
 *
 * A group with nothing the user may open is dropped (see `getNavItems`).
 */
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
          titleKey: "nav.items.subscriptions",
          url: APP_ROUTES.SUBSCRIPTIONS,
          icon: CreditCard,
          levels: ROUTE_ACCESS.SUBSCRIPTIONS,
          requiredFeature: ROUTE_FEATURE_ACCESS.SUBSCRIPTIONS,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.sales",
      items: [
        {
          titleKey: "nav.items.billings",
          url: APP_ROUTES.BILLINGS,
          icon: Receipt,
          levels: ROUTE_ACCESS.BILLINGS,
          inHub: true,
        },
        {
          titleKey: "nav.items.companies",
          url: APP_ROUTES.COMPANIES,
          icon: Landmark,
          levels: ROUTE_ACCESS.COMPANIES,
          inHub: true,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.operations",
      items: [
        {
          titleKey: "nav.items.salesHub",
          url: APP_ROUTES.SALES_HUB,
          icon: Receipt,
          hub: "sales",
        },
        {
          titleKey: "nav.items.purchasingHub",
          url: APP_ROUTES.PURCHASING_HUB,
          icon: ShoppingBag,
          hub: "purchasing",
        },
        {
          titleKey: "nav.items.stockHub",
          url: APP_ROUTES.STOCK_HUB,
          icon: Boxes,
          hub: "stock",
        },
        {
          titleKey: "nav.items.reports",
          url: APP_ROUTES.REPORTS,
          icon: ChartColumn,
          levels: ROUTE_ACCESS.REPORTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.REPORTS,
        },
        {
          titleKey: "nav.items.cashAccounts",
          url: APP_ROUTES.CASH_ACCOUNTS,
          icon: Wallet,
          levels: ROUTE_ACCESS.CASH_ACCOUNTS,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.people",
      items: [
        {
          titleKey: "nav.items.users",
          url: APP_ROUTES.USERS,
          icon: UserCog,
          levels: ROUTE_ACCESS.USERS,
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
      ],
    },
    {
      groupTitleKey: "nav.groups.system",
      items: [
        {
          titleKey: "nav.items.lookups",
          url: APP_ROUTES.LOOKUPS,
          icon: Library,
          levels: ROUTE_ACCESS.LOOKUPS,
        },
        {
          titleKey: "nav.items.businessPermissions",
          url: APP_ROUTES.BUSINESS_PERMISSIONS,
          icon: KeyRound,
          levels: ROUTE_ACCESS.BUSINESS_PERMISSIONS,
        },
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
          titleKey: "nav.items.files",
          url: APP_ROUTES.FILES,
          icon: Files,
          levels: ROUTE_ACCESS.FILES,
        },
        {
          titleKey: "nav.items.tickets",
          url: APP_ROUTES.TICKETS,
          icon: LifeBuoy,
          levels: ROUTE_ACCESS.TICKETS,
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

/** Every switch off — what the sidebar is built with until the answer arrives. */
const NO_FLAGS: HubFlags = {
  inventory: resolveInventorySettings(null),
  sales: resolveSalesSettings(null),
};

function allowedForUser(
  item: NavItem,
  user: IAuthUser,
  flags: HubFlags,
): boolean {
  if (item.hub) {
    return usesHubs(user) && getHubSections(item.hub, user, flags).length > 0;
  }
  if (item.inHub && usesHubs(user)) return false;
  if (item.when && !item.when(flags)) return false;
  if (item.levels?.length && !item.levels.includes(user.level as EUserLevels)) {
    return false;
  }
  if (
    item.requiredFeature &&
    // Everyone inside a business; platform and business owner are exempt,
    // as on the server.
    user.level > EUserLevels.SUPER_ADMIN &&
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

/**
 * Sidebar nav filtered for the signed-in user. `flags` are the business's
 * switches, which decide whether a hub has anything to offer.
 */
export function getNavItems(
  user: IAuthUser,
  flags: HubFlags = NO_FLAGS,
): NavItemGroup[] {
  const level = user.level as EUserLevels;
  return buildNavItems()
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => allowedForUser(item, user, flags))
        .map((item) => withLevelUrl(item, level))
        // A hub's submenu: its sections, already at this user's addresses.
        .map((item) =>
          item.hub
            ? {
                ...item,
                children: getHubSections(item.hub, user, flags).map(
                  (section) => ({
                    titleKey: section.titleKey,
                    url: section.url,
                    icon: section.icon,
                  }),
                ),
              }
            : item,
        ),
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
