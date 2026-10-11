import type { z } from "zod";
import type { updateBusinessFeaturesSchema } from "./schema";

export type TUpdateBusinessFeaturesData = z.input<
  typeof updateBusinessFeaturesSchema
>;
