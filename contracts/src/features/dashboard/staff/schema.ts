import { z } from "zod";
import {
  businessDashboardRenewalSchema,
  businessDashboardStatsSchema,
} from "../business/schema.js";

export const staffDashboardRenewalSchema = businessDashboardRenewalSchema;

/**
 * The business dashboard, as staff see it: same filters and counts, but the
 * business's revenue figures are blanked server-side, and the staff member's
 * own collections are added.
 */
export const staffDashboardStatsSchema = businessDashboardStatsSchema.extend({
  /**
   * Sum of `paidAmount` on billings this staff member recorded via `pay()`,
   * in the selected currency and date range.
   */
  collectedAmount: z.number().nonnegative(),
});
