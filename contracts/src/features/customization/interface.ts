import type { z } from "zod";
import type { businessThemeSchema } from "./schema";

export interface IBusinessTheme extends z.infer<typeof businessThemeSchema> {}
