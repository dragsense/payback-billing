import type { z } from "zod";
import {
  businessListQuerySchema,
  createBusinessSchema,
  updateBusinessAdminSchema,
  resetBusinessAdminPasswordSchema,
  updateBusinessSchema,
} from "./schema";

/** Business fields from the API (no user / company). */
export type TCreateBusinessData = z.input<typeof createBusinessSchema>;

/** API PATCH /businesses/:id body (optional user + company). */
export type TUpdateBusinessData = z.input<typeof updateBusinessSchema>;
export type TBusinessListQuery = z.infer<typeof businessListQuerySchema>;

export type TUpdateBusinessAdminData = z.infer<typeof updateBusinessAdminSchema>;
export type TResetBusinessAdminPasswordData = z.infer<
  typeof resetBusinessAdminPasswordSchema
>;
