import type { z } from "zod";
import type { businessThemeSchema } from "./schema.js";

export interface IBusinessTheme extends z.infer<typeof businessThemeSchema> {}
