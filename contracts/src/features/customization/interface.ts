import type { z } from "zod";
import type {
  businessPortalBrandSchema,
  businessThemeSchema,
} from "./schema";

export interface IBusinessTheme extends z.infer<typeof businessThemeSchema> {}
export interface IBusinessPortalBrand
  extends z.infer<typeof businessPortalBrandSchema> {}
