/** API resources used by route and action authorization. */
export enum EResource {
  USERS = "users",
  SETTINGS = "settings",
  BUSINESS = "business",
  SUBSCRIPTIONS = "subscriptions",
  BUSINESS_SUBSCRIPTIONS = "business_subscriptions",
  BUSINESS_SUBSCRIPTION_BILLINGS = "business_subscription_billings",
  BUSINESS_INTEGRATIONS = "business_integrations",
  BILLINGS = "billings",
  SCHEDULES = "schedules",
  ACTIVITY_LOGS = "activity_logs",
  FILES = "files",
  ROLES = "roles",
  PERMISSIONS = "permissions",
  API_KEYS = "api_keys",
  NOTIFICATIONS = "notifications",
  DASHBOARDS = "dashboards",
}

export enum EPermissionAction {
  CREATE = "create",
  READ = "read",
  UPDATE = "update",
  DELETE = "delete",
  MANAGE = "manage",
}
