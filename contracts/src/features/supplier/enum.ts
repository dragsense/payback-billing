/** Matches DB `suppliers_type_enum`. */
export enum ESupplierType {
  MANUFACTURER = "MANUFACTURER",
  DISTRIBUTOR = "DISTRIBUTOR",
  IMPORTER = "IMPORTER",
  LOCAL_VENDOR = "LOCAL_VENDOR",
}

/** Matches DB `suppliers_status_enum`. A blocked supplier takes no new documents. */
export enum ESupplierStatus {
  ACTIVE = "ACTIVE",
  BLOCKED = "BLOCKED",
}

/**
 * Where the supplier stands on FBR's Active Taxpayers List. Matches DB
 * `suppliers_filerstatus_enum`. `UNKNOWN` until someone has checked.
 */
export enum ESupplierFilerStatus {
  FILER = "FILER",
  NON_FILER = "NON_FILER",
  UNKNOWN = "UNKNOWN",
}
