import type { z } from "zod";
import type { updateSalesSettingsSchema } from "./schema";

export type TUpdateSalesSettingsData = z.infer<typeof updateSalesSettingsSchema>;
