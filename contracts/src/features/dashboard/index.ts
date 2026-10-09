export {
  platformOwnerDashboardQuerySchema,
  platformOwnerDashboardOverviewSchema,
  platformOwnerDashboardStatsSchema,
} from "./platform-owner/index.js";
export type {
  TPlatformOwnerDashboardQuery,
  IPlatformOwnerDashboardStats,
} from "./platform-owner/index.js";

export {
  businessDashboardQuerySchema,
  businessDashboardOverviewSchema,
  businessDashboardRecentBillingSchema,
  businessDashboardRenewalSchema,
  businessDashboardStatsSchema,
} from "./business/index.js";
export type {
  IBusinessDashboardStats,
  TBusinessDashboardQuery,
} from "./business/index.js";

export {
  staffDashboardRenewalSchema,
  staffDashboardStatsSchema,
} from "./staff/index.js";
export type { IStaffDashboardStats } from "./staff/index.js";

export {
  clientDashboardSubscriptionSchema,
  clientDashboardInvoiceSchema,
  clientDashboardStatsSchema,
} from "./client/index.js";
export type {
  IClientDashboardStats,
  IClientDashboardSubscription,
  IClientDashboardInvoice,
} from "./client/index.js";

export {
  ownerDashboardBusinessSchema,
  ownerDashboardStatsSchema,
} from "./owner/index.js";
export type {
  IOwnerDashboardBusiness,
  IOwnerDashboardStats,
} from "./owner/index.js";
