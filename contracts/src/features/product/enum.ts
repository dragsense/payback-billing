/**
 * How individual stock of a product is told apart. Matches DB
 * `products_trackingtype_enum`.
 */
export enum EProductTrackingType {
  NONE = "NONE",
  /** By batch number, each with its own expiry date. */
  BATCH = "BATCH",
  /** One serial number or IMEI per piece. */
  SERIAL = "SERIAL",
}
