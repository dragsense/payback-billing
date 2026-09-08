import type { z } from "zod";
import type { productSchema } from "./schema.js";

export interface IProduct extends z.infer<typeof productSchema> {}
