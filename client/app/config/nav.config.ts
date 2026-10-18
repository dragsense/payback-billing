import {
  Activity,
  Bell,
  Boxes,
  Briefcase,
  BookOpenText,
  Code2,
  Coins,
  Building2,
  CalendarClock,
  ChartColumn,
  Contact,
  CreditCard,
  Diff,
  FileSpreadsheet,
  Files,
  HandCoins,
  KeyRound,
  Landmark,
  Layers,
  LayoutDashboard,
  Library,
  LifeBuoy,
  MessageSquare,
  Package,
  PackageCheck,
  Receipt,
  ReceiptText,
  Settings,
  Scale,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  Undo2,
  UserCog,
  UserRound,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import {
  EResource,
  ESubscriptionFeatures,
  EUserLevels,
  resolveInventorySettings,
  resolveSalesSettings,
  type IAuthUser,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";
import { canReadResource } from "~/lib/permissions";
import { getAppConfig } from "./app.config";
import {
  APP_ROUTES,
  ROUTE_ACCESS,
  ROUTE_FEATURE_ACCESS,
  buildLevelRoute,
  stripLevelSegment,
} from "./routes.config";

export type NavFlags = {
  inventory: ReturnType<typeof resolveInventorySettings>;
  sales: ReturnType<typeof resolveSalesSettings>;
};

export type NavItem = {
  titleKey: TranslationKey;
  url: string;
  icon?: LucideIcon;
  levels?: EUserLevels[];
  /** Business-plan feature required beyond level access (ignored for platform owner). */
  requiredFeature?: ESubscriptionFeatures;
  /** API resource a staff member must be able to read to see this link. */
  requiredResource?: EResource;
  /** Open in a new tab (e.g. Bull Board). */
  external?: boolean;
  /** The switches this link needs on. Left out, it is always offered. */
  when?: (flags: NavFlags) => boolean;
};

export type NavItemGroup = {
  groupTitleKey: TranslationKey;
  /** Shown on nested groups (the sidebar's hover flyouts). */
  icon?: LucideIcon;
  /** Title to show instead of `groupTitleKey` for particular levels. */
  levelTitleKeys?: Partial<Record<EUserLevels, TranslationKey>>;
  items: NavItem[];
  groups?: NavItemGroup[];
  when?: (flags: NavFlags) => boolean;
};

/**
 * Sidebar groups, in the order they are read:
 *
 *  - overview — the dashboard
 *  - business — the businesses and the plans sold
 *  - sales, purchasing and inventory — direct links, filtered by the
 *    business's settings and each route's access rules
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
          requiredResource: EResource.DASHBOARDS,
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
          requiredResource: EResource.CLIENT_SUBSCRIPTION_PLANS,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.sales",
      // Business owners and clients are the ones paying — it isn't "sales" to them.
      levelTitleKeys: {
        [EUserLevels.SUPER_ADMIN]: "nav.groups.billing",
        [EUserLevels.CLIENT]: "nav.groups.billing",
      },
      items: [
        {
          titleKey: "nav.items.billings",
          url: APP_ROUTES.BILLINGS,
          icon: Receipt,
          levels: ROUTE_ACCESS.BILLINGS,
          requiredResource: EResource.BILLINGS,
        },
        {
          titleKey: "nav.items.clients",
          url: APP_ROUTES.CLIENTS,
          icon: Users,
          levels: ROUTE_ACCESS.CLIENTS,
          requiredResource: EResource.CLIENTS,
        },
      ],
      groups: [
        {
          groupTitleKey: "nav.groups.salesOperations",
          icon: Briefcase,
          levelTitleKeys: {
            [EUserLevels.SUPER_ADMIN]: "nav.groups.billingOperations",
            [EUserLevels.CLIENT]: "nav.groups.billingOperations",
          },
          items: [
            {
              titleKey: "nav.items.companies",
              url: APP_ROUTES.COMPANIES,
              icon: Landmark,
              levels: ROUTE_ACCESS.COMPANIES,
              requiredResource: EResource.COMPANY,
            },
            {
              titleKey: "nav.items.salesReturns",
              url: APP_ROUTES.SALES_RETURNS,
              icon: Undo2,
              levels: ROUTE_ACCESS.SALES_RETURNS,
              requiredResource: EResource.BILLINGS,
              when: ({ sales }) => sales.linkedReturns,
            },
            {
              titleKey: "nav.items.salesReports",
              url: APP_ROUTES.SALES_REPORTS,
              icon: ChartColumn,
              levels: ROUTE_ACCESS.SALES_REPORTS,
              requiredResource: EResource.BILLINGS,
            },
            {
              titleKey: "nav.items.salesSettings",
              url: APP_ROUTES.SALES_SETTINGS,
              icon: SlidersHorizontal,
              levels: ROUTE_ACCESS.SALES_SETTINGS,
            },
          ],
        },
      ],
    },

    {
      groupTitleKey: "nav.groups.stockAndPurchases",
      items: [
          {
              titleKey: "nav.items.products",
              url: APP_ROUTES.PRODUCTS,
              icon: Package,
              levels: ROUTE_ACCESS.PRODUCTS,
              requiredFeature: ROUTE_FEATURE_ACCESS.PRODUCTS,
              requiredResource: EResource.PRODUCTS,
            },
        {
          titleKey: "nav.items.inventorySettings",
          url: APP_ROUTES.INVENTORY_SETTINGS,
          icon: SlidersHorizontal,
          levels: ROUTE_ACCESS.INVENTORY_SETTINGS,
          requiredFeature: ROUTE_FEATURE_ACCESS.INVENTORY_SETTINGS,
          requiredResource: EResource.INVENTORY_SETTINGS,
        },
      ],
      groups: [
        {
          groupTitleKey: "nav.groups.purchasing",
          icon: ShoppingCart,
          when: ({ inventory }) => inventory.inventoryEnabled,
          items: [
            {
              titleKey: "nav.items.purchases",
              url: APP_ROUTES.PURCHASES,
              icon: ReceiptText,
              levels: ROUTE_ACCESS.PURCHASES,
              requiredFeature: ROUTE_FEATURE_ACCESS.PURCHASES,
              requiredResource: EResource.PURCHASES,
            },
            {
              titleKey: "nav.items.purchaseReturns",
              url: APP_ROUTES.PURCHASE_RETURNS,
              icon: Undo2,
              levels: ROUTE_ACCESS.PURCHASE_RETURNS,
              requiredFeature: ROUTE_FEATURE_ACCESS.PURCHASE_RETURNS,
              requiredResource: EResource.PURCHASE_RETURNS,
            },
            {
              titleKey: "nav.items.suppliers",
              url: APP_ROUTES.SUPPLIERS,
              icon: Truck,
              levels: ROUTE_ACCESS.SUPPLIERS,
              requiredFeature: ROUTE_FEATURE_ACCESS.SUPPLIERS,
              requiredResource: EResource.SUPPLIERS,
            },
          ],
        },
        {
          groupTitleKey: "nav.groups.inventory",
          icon: Warehouse,
          when: ({ inventory }) => inventory.inventoryEnabled,
          items: [
            {
              titleKey: "nav.items.reports",
              url: APP_ROUTES.REPORTS,
              icon: ChartColumn,
              levels: ROUTE_ACCESS.REPORTS,
              requiredFeature: ROUTE_FEATURE_ACCESS.REPORTS,
              requiredResource: EResource.INVENTORY_REPORTS,
            },
            {
              titleKey: "nav.items.stockInHand",
              url: APP_ROUTES.STOCK_IN_HAND,
              icon: PackageCheck,
              levels: ROUTE_ACCESS.STOCK_IN_HAND,
              requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_IN_HAND,
              requiredResource: EResource.INVENTORY_REPORTS,
            },
            {
              titleKey: "nav.items.stockLedger",
              url: APP_ROUTES.STOCK_LEDGER,
              icon: BookOpenText,
              levels: ROUTE_ACCESS.STOCK_LEDGER,
              requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_LEDGER,
              requiredResource: EResource.INVENTORY_REPORTS,
            },
            {
              titleKey: "nav.items.openingStocks",
              url: APP_ROUTES.OPENING_STOCKS,
              icon: Boxes,
              levels: ROUTE_ACCESS.OPENING_STOCKS,
              requiredFeature: ROUTE_FEATURE_ACCESS.OPENING_STOCKS,
              requiredResource: EResource.OPENING_STOCKS,
            },
            {
              titleKey: "nav.items.stockAdjustments",
              url: APP_ROUTES.STOCK_ADJUSTMENTS,
              icon: Diff,
              levels: ROUTE_ACCESS.STOCK_ADJUSTMENTS,
              requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_ADJUSTMENTS,
              requiredResource: EResource.STOCK_ADJUSTMENTS,
            },
          ],
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.finance",
      items: [
        {
          titleKey: "nav.items.cashAccounts",
          url: APP_ROUTES.CASH_ACCOUNTS,
          icon: Wallet,
          levels: ROUTE_ACCESS.CASH_ACCOUNTS,
          requiredResource: EResource.CASH_ACCOUNTS,
        },
        {
          titleKey: "nav.items.receivables",
          url: APP_ROUTES.RECEIVABLES,
          icon: Scale,
          levels: ROUTE_ACCESS.RECEIVABLES,
          requiredResource: EResource.RECEIVABLES,
        },
        {
          titleKey: "nav.items.payables",
          url: APP_ROUTES.PAYABLES,
          icon: Scale,
          levels: ROUTE_ACCESS.PAYABLES,
          requiredFeature: ROUTE_FEATURE_ACCESS.PAYABLES,
          requiredResource: EResource.PAYABLES,
          when: ({ inventory }) => inventory.inventoryEnabled,
        },
        {
          titleKey: "nav.items.clientReceipts",
          url: APP_ROUTES.CLIENT_RECEIPTS,
          icon: Wallet,
          levels: ROUTE_ACCESS.CLIENT_RECEIPTS,
          requiredResource: EResource.CLIENT_RECEIPTS,
          when: ({ sales }) => sales.clientReceipts,
        },
        {
          titleKey: "nav.items.supplierPayments",
          url: APP_ROUTES.SUPPLIER_PAYMENTS,
          icon: HandCoins,
          levels: ROUTE_ACCESS.SUPPLIER_PAYMENTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.SUPPLIER_PAYMENTS,
          requiredResource: EResource.SUPPLIER_PAYMENTS,
          when: ({ inventory }) => inventory.inventoryEnabled,
        },
        {
          titleKey: "nav.items.inputTaxRegister",
          url: APP_ROUTES.INPUT_TAX_REGISTER,
          icon: FileSpreadsheet,
          levels: ROUTE_ACCESS.INPUT_TAX_REGISTER,
          requiredFeature: ROUTE_FEATURE_ACCESS.INPUT_TAX_REGISTER,
          requiredResource: EResource.INPUT_TAX,
          when: ({ inventory }) => inventory.inventoryEnabled,
        },
        {
          titleKey: "nav.items.currencySettings",
          url: APP_ROUTES.CURRENCY_SETTINGS,
          icon: Coins,
          levels: ROUTE_ACCESS.CURRENCY_SETTINGS,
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
          requiredResource: EResource.USERS,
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
          titleKey: "nav.items.apiDocs",
          url: APP_ROUTES.API_DOCS,
          icon: Code2,
          levels: ROUTE_ACCESS.API_DOCS,
          requiredFeature: ROUTE_FEATURE_ACCESS.API_DOCS,
        },
        {
          titleKey: "nav.items.tickets",
          url: APP_ROUTES.TICKETS,
          icon: LifeBuoy,
          levels: ROUTE_ACCESS.TICKETS,
        },
        {
          titleKey: "nav.items.contacts",
          url: APP_ROUTES.CONTACTS,
          icon: MessageSquare,
          levels: ROUTE_ACCESS.CONTACTS,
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
const NO_FLAGS: NavFlags = {
  inventory: resolveInventorySettings(null),
  sales: resolveSalesSettings(null),
};

function allowedForUser(
  item: NavItem,
  user: IAuthUser,
  flags: NavFlags,
): boolean {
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

  if (
    user.level === EUserLevels.STAFF &&
    item.requiredResource &&
    !canReadResource(user, item.requiredResource)
  ) {
    return false;
  }

  return true;
}

function flattenItems(groups: NavItemGroup[]): NavItem[] {
  return groups.flatMap((group) => [
    ...group.items,
    ...flattenItems(group.groups ?? []),
  ]);
}

/**
 * Route-level permission gate (`AccessGuard`): a staff member opens a page
 * only when they may read its nav link's resource — the sidebar's own rule,
 * so a hidden link is a closed URL too. Detail pages follow their list page.
 */
export function canAccessRoute(pathname: string, user: IAuthUser): boolean {
  if (user.level !== EUserLevels.STAFF) return true;
  const path = stripLevelSegment(pathname);
  const item = flattenItems(buildNavItems())
    .filter(
      (entry) =>
        !entry.external &&
        (path === entry.url || path.startsWith(`${entry.url}/`)),
    )
    .sort((a, b) => b.url.length - a.url.length)[0];
  return !item?.requiredResource || canReadResource(user, item.requiredResource);
}

/** Resolve an item's `url` to the signed-in user's own role prefix (external links untouched). */
function withLevelUrl(item: NavItem, level: EUserLevels): NavItem {
  return {
    ...item,
    url: item.external ? item.url : buildLevelRoute(level, item.url),
  };
}

/** Sidebar nav filtered for the signed-in user and the business's switches. */
export function getNavItems(
  user: IAuthUser,
  flags: NavFlags = NO_FLAGS,
): NavItemGroup[] {
  const level = user.level as EUserLevels;
  const filterGroup = (group: NavItemGroup): NavItemGroup | undefined => {
    if (group.when && !group.when(flags)) return undefined;

    const filteredGroup = {
      ...group,
      groupTitleKey: group.levelTitleKeys?.[level] ?? group.groupTitleKey,
      items: group.items
        .filter((item) => allowedForUser(item, user, flags))
        .map((item) => withLevelUrl(item, level)),
      groups: group.groups
        ?.map(filterGroup)
        .filter((nested): nested is NavItemGroup => nested !== undefined)
        .filter(
          (nested) =>
            nested.items.length > 0 || (nested.groups?.length ?? 0) > 0,
        ),
    };
    return filteredGroup;
  };
  return buildNavItems()
    .map(filterGroup)
    .filter((group): group is NavItemGroup => group !== undefined)
    .filter((group) => group.items.length > 0 || (group.groups?.length ?? 0) > 0);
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
