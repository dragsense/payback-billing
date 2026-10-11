import { z } from "zod";
import {
  businessDashboardRenewalSchema,
  businessDashboardStatsSchema,
} from "../business/schema";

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
  /**
   * Which blocks this staff member may see, from their own permissions. A
   * block that is off also arrives empty — the flag is so the page can leave
   * it out rather than show zeros.
   */
  sections: z.object({
    /** Pending, overdue, status mix, recent billings — `billings:read`. */
    billings: z.boolean(),
    /** What they collected themselves — `billings:pay`. */
    collections: z.boolean(),
    /** Upcoming renewals — `client_clientSubscriptions:read`. */
    renewals: z.boolean(),
    /** Top products and customers, sales returns — `billings:read`. */
    sales: z.boolean().optional(),
    /** Stock counts and what needs attention — `products:read`. */
    stock: z.boolean().optional(),
    /** Stock value and profit — `products:view_cost`. */
    cost: z.boolean().optional(),
    /** What is owed to suppliers — `payables:read`. */
    payables: z.boolean().optional(),
  }),
});
