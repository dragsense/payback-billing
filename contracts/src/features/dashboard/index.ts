export {
  platformOwnerDashboardQuerySchema,
  platformOwnerDashboardOverviewSchema,
  platformOwnerDashboardStatsSchema,
} from "./platform-owner/index";
export type {
  TPlatformOwnerDashboardQuery,
  IPlatformOwnerDashboardStats,
} from "./platform-owner/index";

export {
  businessDashboardQuerySchema,
  businessDashboardOverviewSchema,
  businessDashboardRecentBillingSchema,
  businessDashboardRenewalSchema,
  businessDashboardStatsSchema,
} from "./business/index";
export type {
  IBusinessDashboardStats,
  TBusinessDashboardQuery,
} from "./business/index";

export {
  staffDashboardRenewalSchema,
  staffDashboardStatsSchema,
} from "./staff/index";
export type { IStaffDashboardStats } from "./staff/index";

export {
  clientDashboardSubscriptionSchema,
  clientDashboardInvoiceSchema,
  clientDashboardStatsSchema,
} from "./client/index";
export type {
  IClientDashboardStats,
  IClientDashboardSubscription,
  IClientDashboardInvoice,
} from "./client/index";

export {
  ownerDashboardBusinessSchema,
  ownerDashboardStatsSchema,
} from "./owner/index";
export type {
  IOwnerDashboardBusiness,
  IOwnerDashboardStats,
} from "./owner/index";
