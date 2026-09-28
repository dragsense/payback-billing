import type { z } from "zod";
import type { updateBusinessFeaturesSchema } from "./schema.js";

export type TUpdateBusinessFeaturesData = z.input<
  typeof updateBusinessFeaturesSchema
>;
