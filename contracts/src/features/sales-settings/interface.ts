import type { z } from "zod";
import type { salesSettingsSchema } from "./schema";

export interface ISalesSettings extends z.infer<typeof salesSettingsSchema> {}
