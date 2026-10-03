import type { z } from "zod";
import type { updateBusinessThemeSchema } from "./schema.js";

export type TUpdateBusinessThemeData = z.input<
  typeof updateBusinessThemeSchema
>;
