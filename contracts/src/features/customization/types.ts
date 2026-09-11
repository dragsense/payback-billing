import type { z } from "zod";
import type {
  resetCustomizationSectionSchema,
  updateCustomizationSchema,
} from "./schema.js";

export type TUpdateCustomizationData = z.input<
  typeof updateCustomizationSchema
>;
export type TResetCustomizationSectionData = z.input<
  typeof resetCustomizationSectionSchema
>;
