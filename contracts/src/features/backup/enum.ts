/** What a backup holds. Stored on `backups.type`; also its URL segment. */
export enum EBackupType {
  BILLINGS = "billings",
  PRODUCTS = "products",
  SUPPLIERS = "suppliers",
  CLIENTS = "clients",
  /** A large report from the stock and purchasing reports page. */
  INVENTORY_REPORTS = "inventory_reports",
  SALES_REPORTS = "sales_reports",
  STAFF_REPORTS = "staff_reports",
}

export enum EBackupStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

/** A backup nobody downloaded is removed after this many days. */
export const BACKUP_RETENTION_DAYS = 7;
