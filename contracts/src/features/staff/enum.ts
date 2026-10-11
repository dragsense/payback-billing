/** How a staff member is paid. */
export enum EStaffPayType {
  /** Fixed monthly salary. */
  FIXED = "fixed",
  /** Paid by the hour — every payment records the hours it covers. */
  HOURLY = "hourly",
  /** Paid per job / on demand — no monthly figure to owe against. */
  ON_DEMAND = "on_demand",
}
