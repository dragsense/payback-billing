import type { z } from "zod";
import type { businessFeaturesSchema } from "./schema";

export interface IBusinessFeatures
  extends z.infer<typeof businessFeaturesSchema> {}
