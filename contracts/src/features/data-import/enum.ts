/** What a sheet is imported into. Stored on `data_imports.type`. */
export enum EDataImportType {
  /** The FBR DSI template — fixed columns, no mapping step. */
  BILLING_TAX = "billing_tax",
  /** Any sheet of invoices, with its columns mapped by the user. */
  BILLINGS = "billings",
  PRODUCTS = "products",
  SUPPLIERS = "suppliers",
  CLIENTS = "clients",
}

export enum EDataImportStatus {
  /** The file is stored and its columns read; waiting for the mapping. */
  UPLOADED = "UPLOADED",
  /** Queued. */
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

/** How a mapped cell is read before it reaches the module. */
export enum EDataImportFieldType {
  TEXT = "text",
  NUMBER = "number",
  DATE = "date",
  BOOLEAN = "boolean",
}
