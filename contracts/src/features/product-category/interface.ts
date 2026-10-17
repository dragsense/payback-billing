import type { z } from "zod";
import type { productCategorySchema } from "./schema";

export interface IProductCategory
  extends z.infer<typeof productCategorySchema> {}
