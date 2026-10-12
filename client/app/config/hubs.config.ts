import {
  BookOpenText,
  Boxes,
  ChartColumn,
  Diff,
  FileSpreadsheet,
  HandCoins,
  Landmark,
  Package,
  PackageCheck,
  Receipt,
  ReceiptText,
  Scale,
  SlidersHorizontal,
  Truck,
  Undo2,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  EUserLevels,
  type IAuthUser,
  type IInventorySettings,
  type ISalesSettings,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";
import {
  APP_ROUTES,
  ROUTE_ACCESS,
  ROUTE_FEATURE_ACCESS,
  buildLevelRoute,
  getRouteKeyForPath,
} from "./routes.config";

type RouteKey = keyof typeof APP_ROUTES;

export type HubId = "sales" | "purchasing" | "stock";

/** The business's switches — what decides which sections a hub offers. */
export type HubFlags = {
  inventory: IInventorySettings;
  sales: ISalesSettings;
};

export type HubSection = {
  key: RouteKey;
  titleKey: TranslationKey;
  icon: LucideIcon;
  /**
   * The switches this section needs on. Left out, it is always offered. A
   * section that is switched off is only left out of the menu — its page still
   * opens from a link, and says it is not enabled.
   */
  when?: (flags: HubFlags) => boolean;
};

export type Hub = {
  id: HubId;
  titleKey: TranslationKey;
  /** The hub's own address — it passes the user on to a section. */
  home: RouteKey;
  /** Where the hub opens, when that section is on offer — else its first. */
  landing: RouteKey;
  sections: HubSection[];
  /** Pages that belong to the hub without being a section of it. */
  related?: RouteKey[];
};

const stockOn = ({ inventory }: HubFlags) => inventory.inventoryEnabled;

/**
 * The three hubs: one sidebar entry each, opening a submenu of the sections
 * the business has switched on. Each section is the page it always was, at
 * the address it always had — the hub only gathers them.
 *
 * The order here is the order of the menu: the documents in the order they
 * are raised, then who they are raised to, then the settings.
 */
export const HUBS: Record<HubId, Hub> = {
  sales: {
    id: "sales",
    titleKey: "nav.items.salesHub",
    home: "SALES_HUB",
    landing: "BILLINGS",
    related: ["BILLING_DETAIL", "CLIENT_DETAIL", "COMPANY_DETAIL"],
    sections: [
      { key: "BILLINGS", titleKey: "nav.items.invoices", icon: Receipt },
      {
        key: "SALES_RETURNS",
        titleKey: "nav.items.salesReturns",
        icon: Undo2,
        when: ({ sales }) => sales.linkedReturns,
      },
      {
        key: "CLIENT_RECEIPTS",
        titleKey: "nav.items.clientReceipts",
        icon: Wallet,
        when: ({ sales }) => sales.clientReceipts,
      },
      { key: "RECEIVABLES", titleKey: "nav.items.receivables", icon: Scale },
      { key: "CLIENTS", titleKey: "nav.items.clients", icon: Users },
      { key: "COMPANIES", titleKey: "nav.items.companies", icon: Landmark },
      {
        // Without stock, products are only a price list for invoices.
        key: "PRODUCTS",
        titleKey: "nav.items.products",
        icon: Package,
        when: (flags) => !stockOn(flags),
      },
      {
        key: "SALES_REPORTS",
        titleKey: "nav.items.salesReports",
        icon: ChartColumn,
      },
      {
        key: "SALES_SETTINGS",
        titleKey: "nav.items.salesSettings",
        icon: SlidersHorizontal,
      },
    ],
  },
  purchasing: {
    id: "purchasing",
    titleKey: "nav.items.purchasingHub",
    home: "PURCHASING_HUB",
    landing: "PURCHASES",
    sections: [
      {
        key: "PURCHASES",
        titleKey: "nav.items.purchases",
        icon: ReceiptText,
        when: stockOn,
      },
      {
        key: "PURCHASE_RETURNS",
        titleKey: "nav.items.purchaseReturns",
        icon: Undo2,
        when: stockOn,
      },
      {
        key: "SUPPLIER_PAYMENTS",
        titleKey: "nav.items.supplierPayments",
        icon: HandCoins,
        when: stockOn,
      },
      {
        key: "PAYABLES",
        titleKey: "nav.items.payables",
        icon: Scale,
        when: stockOn,
      },
      {
        key: "INPUT_TAX_REGISTER",
        titleKey: "nav.items.inputTaxRegister",
        icon: FileSpreadsheet,
        when: stockOn,
      },
      {
        key: "SUPPLIERS",
        titleKey: "nav.items.suppliers",
        icon: Truck,
        when: stockOn,
      },
      // One page of purchasing and stock reports, reached from both hubs.
      {
        key: "REPORTS",
        titleKey: "nav.items.purchaseReports",
        icon: ChartColumn,
        when: stockOn,
      },
    ],
  },
  stock: {
    id: "stock",
    titleKey: "nav.items.stockHub",
    home: "STOCK_HUB",
    landing: "STOCK_IN_HAND",
    sections: [
      {
        key: "STOCK_IN_HAND",
        titleKey: "nav.items.stockInHand",
        icon: PackageCheck,
        when: stockOn,
      },
      {
        key: "STOCK_LEDGER",
        titleKey: "nav.items.stockLedger",
        icon: BookOpenText,
        when: stockOn,
      },
      {
        key: "PRODUCTS",
        titleKey: "nav.items.products",
        icon: Package,
        when: stockOn,
      },
      {
        key: "OPENING_STOCKS",
        titleKey: "nav.items.openingStocks",
        icon: Boxes,
        when: stockOn,
      },
      {
        key: "STOCK_ADJUSTMENTS",
        titleKey: "nav.items.stockAdjustments",
        icon: Diff,
        when: stockOn,
      },
      {
        key: "REPORTS",
        titleKey: "nav.items.reports",
        icon: ChartColumn,
        when: stockOn,
      },
      {
        // Always there for whoever may open it: it is where stock is turned on.
        key: "INVENTORY_SETTINGS",
        titleKey: "nav.items.inventorySettings",
        icon: SlidersHorizontal,
      },
    ],
  },
};

export const HUB_IDS = Object.keys(HUBS) as HubId[];

/** The hubs are a business's own view — its admin and its staff. */
export function usesHubs(user: Pick<IAuthUser, "level">): boolean {
  return user.level === EUserLevels.ADMIN || user.level === EUserLevels.STAFF;
}

/** Level and plan feature, as the sidebar and the route tree check them. */
function mayOpen(key: RouteKey, user: IAuthUser): boolean {
  const levels = ROUTE_ACCESS[key];
  if (levels && !levels.includes(user.level as EUserLevels)) return false;
  const feature = ROUTE_FEATURE_ACCESS[key];
  if (
    feature &&
    user.level > EUserLevels.SUPER_ADMIN &&
    !user.subscriptionFeatures?.includes(feature)
  ) {
    return false;
  }
  return true;
}

export type ResolvedHubSection = HubSection & { url: string };

/** A hub's sections as this user sees them: allowed, and switched on. */
export function getHubSections(
  hub: HubId,
  user: IAuthUser,
  flags: HubFlags,
): ResolvedHubSection[] {
  if (!usesHubs(user)) return [];
  return HUBS[hub].sections
    .filter((section) => mayOpen(section.key, user))
    .filter((section) => !section.when || section.when(flags))
    .map((section) => ({
      ...section,
      url: buildLevelRoute(user.level as EUserLevels, APP_ROUTES[section.key]),
    }));
}

/**
 * Which hub a page belongs to. A page listed in two hubs (products) belongs
 * to the one offering it under the current switches; a section that is
 * switched off still belongs to the hub that lists it.
 */
export function getHubForPath(
  pathname: string,
  flags: HubFlags,
): HubId | undefined {
  const key = getRouteKeyForPath(pathname);
  if (!key) return undefined;
  const lists = (id: HubId) =>
    HUBS[id].home === key ||
    HUBS[id].related?.includes(key) ||
    HUBS[id].sections.some((section) => section.key === key);
  const offers = (id: HubId) =>
    HUBS[id].sections.some(
      (section) =>
        section.key === key && (!section.when || section.when(flags)),
    );
  return HUB_IDS.find(offers) ?? HUB_IDS.find(lists);
}

/** Where a hub opens for this user, or `undefined` when it offers them nothing. */
export function getHubLanding(
  hub: HubId,
  user: IAuthUser,
  flags: HubFlags,
): string | undefined {
  const sections = getHubSections(hub, user, flags);
  return (
    sections.find((section) => section.key === HUBS[hub].landing) ?? sections[0]
  )?.url;
}

/** The hub whose sidebar link this route is, if it is one. */
export function getHubByHome(key: RouteKey | undefined): HubId | undefined {
  return HUB_IDS.find((id) => HUBS[id].home === key);
}
