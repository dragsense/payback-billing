import type { z } from "zod";
import type { updateBusinessThemeSchema } from "./schema";

export type TUpdateBusinessThemeData = z.input<
  typeof updateBusinessThemeSchema
>;
