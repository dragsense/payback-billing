import {
  Activity,
  ArrowLeftRight,
  Barcode,
  ChartColumn,
  Ship,
  Bell,
  BookOpenText,
  Boxes,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Diff,
  CreditCard,
  Files,
  FileSpreadsheet,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Layers,
  Package,
  PackageCheck,
  PackageOpen,
  Receipt,
  ReceiptText,
  Scale,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Undo2,
  Warehouse,
  UserCog,
  UserRound,
  Users,
  Contact,
  type LucideIcon,
  KeyRound,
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

/**
 * Sidebar groups, in the order they are read:
 *
 *  - overview — the dashboard
 *  - business — the businesses, the plans sold, and who is traded with:
 *                customers, the catalogue and suppliers
 *  - sales    — who is billed and what for: invoices, customers, catalogue
 *  - purchasing — what is bought and owed: orders, receipts, invoices,
 *                 returns, payments, payables and the input tax register
 *  - inventory — where stock is and how it moves: what is in hand, the
 *                ledger, warehouses, transfers, corrections, counts and the
 *                module's switches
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
        {
          titleKey: "nav.items.clients",
          url: APP_ROUTES.CLIENTS,
          icon: Users,
          levels: ROUTE_ACCESS.CLIENTS,
        },
        {
          titleKey: "nav.items.products",
          url: APP_ROUTES.PRODUCTS,
          icon: Package,
          levels: ROUTE_ACCESS.PRODUCTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.PRODUCTS,
        },
        {
          titleKey: "nav.items.suppliers",
          url: APP_ROUTES.SUPPLIERS,
          icon: Truck,
          levels: ROUTE_ACCESS.SUPPLIERS,
          requiredFeature: ROUTE_FEATURE_ACCESS.SUPPLIERS,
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
        },
        {
          titleKey: "nav.items.companies",
          url: APP_ROUTES.COMPANIES,
          icon: Landmark,
          levels: ROUTE_ACCESS.COMPANIES,
        },
        {
          titleKey: "nav.items.salesReports",
          url: APP_ROUTES.SALES_REPORTS,
          icon: ChartColumn,
          levels: ROUTE_ACCESS.SALES_REPORTS,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.purchasing",
      items: [
        {
          titleKey: "nav.items.purchaseOrders",
          url: APP_ROUTES.PURCHASE_ORDERS,
          icon: ClipboardList,
          levels: ROUTE_ACCESS.PURCHASE_ORDERS,
          requiredFeature: ROUTE_FEATURE_ACCESS.PURCHASE_ORDERS,
        },
        {
          titleKey: "nav.items.goodsReceipts",
          url: APP_ROUTES.GOODS_RECEIPTS,
          icon: PackageOpen,
          levels: ROUTE_ACCESS.GOODS_RECEIPTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.GOODS_RECEIPTS,
        },
        {
          titleKey: "nav.items.purchases",
          url: APP_ROUTES.PURCHASES,
          icon: ReceiptText,
          levels: ROUTE_ACCESS.PURCHASES,
          requiredFeature: ROUTE_FEATURE_ACCESS.PURCHASES,
        },
        {
          titleKey: "nav.items.purchaseReturns",
          url: APP_ROUTES.PURCHASE_RETURNS,
          icon: Undo2,
          levels: ROUTE_ACCESS.PURCHASE_RETURNS,
          requiredFeature: ROUTE_FEATURE_ACCESS.PURCHASE_RETURNS,
        },
        {
          titleKey: "nav.items.supplierPayments",
          url: APP_ROUTES.SUPPLIER_PAYMENTS,
          icon: HandCoins,
          levels: ROUTE_ACCESS.SUPPLIER_PAYMENTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.SUPPLIER_PAYMENTS,
        },
        {
          titleKey: "nav.items.payables",
          url: APP_ROUTES.PAYABLES,
          icon: Scale,
          levels: ROUTE_ACCESS.PAYABLES,
          requiredFeature: ROUTE_FEATURE_ACCESS.PAYABLES,
        },
        {
          titleKey: "nav.items.inputTaxRegister",
          url: APP_ROUTES.INPUT_TAX_REGISTER,
          icon: FileSpreadsheet,
          levels: ROUTE_ACCESS.INPUT_TAX_REGISTER,
          requiredFeature: ROUTE_FEATURE_ACCESS.INPUT_TAX_REGISTER,
        },
        {
          titleKey: "nav.items.landedCosts",
          url: APP_ROUTES.LANDED_COSTS,
          icon: Ship,
          levels: ROUTE_ACCESS.LANDED_COSTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.LANDED_COSTS,
        },
      ],
    },
    {
      groupTitleKey: "nav.groups.inventory",
      items: [
        {
          titleKey: "nav.items.stockInHand",
          url: APP_ROUTES.STOCK_IN_HAND,
          icon: PackageCheck,
          levels: ROUTE_ACCESS.STOCK_IN_HAND,
          requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_IN_HAND,
        },
        {
          titleKey: "nav.items.stockLedger",
          url: APP_ROUTES.STOCK_LEDGER,
          icon: BookOpenText,
          levels: ROUTE_ACCESS.STOCK_LEDGER,
          requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_LEDGER,
        },
        {
          titleKey: "nav.items.warehouses",
          url: APP_ROUTES.WAREHOUSES,
          icon: Warehouse,
          levels: ROUTE_ACCESS.WAREHOUSES,
          requiredFeature: ROUTE_FEATURE_ACCESS.WAREHOUSES,
        },
        {
          titleKey: "nav.items.openingStocks",
          url: APP_ROUTES.OPENING_STOCKS,
          icon: Boxes,
          levels: ROUTE_ACCESS.OPENING_STOCKS,
          requiredFeature: ROUTE_FEATURE_ACCESS.OPENING_STOCKS,
        },
        {
          titleKey: "nav.items.stockTransfers",
          url: APP_ROUTES.STOCK_TRANSFERS,
          icon: ArrowLeftRight,
          levels: ROUTE_ACCESS.STOCK_TRANSFERS,
          requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_TRANSFERS,
        },
        {
          titleKey: "nav.items.stockAdjustments",
          url: APP_ROUTES.STOCK_ADJUSTMENTS,
          icon: Diff,
          levels: ROUTE_ACCESS.STOCK_ADJUSTMENTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_ADJUSTMENTS,
        },
        {
          titleKey: "nav.items.stockCounts",
          url: APP_ROUTES.STOCK_COUNTS,
          icon: ClipboardCheck,
          levels: ROUTE_ACCESS.STOCK_COUNTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.STOCK_COUNTS,
        },
        {
          titleKey: "nav.items.productSerials",
          url: APP_ROUTES.PRODUCT_SERIALS,
          icon: Barcode,
          levels: ROUTE_ACCESS.PRODUCT_SERIALS,
          requiredFeature: ROUTE_FEATURE_ACCESS.PRODUCT_SERIALS,
        },
        {
          titleKey: "nav.items.reports",
          url: APP_ROUTES.REPORTS,
          icon: ChartColumn,
          levels: ROUTE_ACCESS.REPORTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.REPORTS,
        },
        {
          titleKey: "nav.items.inventorySettings",
          url: APP_ROUTES.INVENTORY_SETTINGS,
          icon: SlidersHorizontal,
          levels: ROUTE_ACCESS.INVENTORY_SETTINGS,
          requiredFeature: ROUTE_FEATURE_ACCESS.INVENTORY_SETTINGS,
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
        {
          titleKey: "nav.items.staffReports",
          url: APP_ROUTES.STAFF_REPORTS,
          icon: ChartColumn,
          levels: ROUTE_ACCESS.STAFF_REPORTS,
          requiredFeature: ROUTE_FEATURE_ACCESS.STAFF_REPORTS,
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

function allowedForUser(item: NavItem, user: IAuthUser): boolean {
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
