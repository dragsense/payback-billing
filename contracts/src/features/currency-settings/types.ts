import type { z } from "zod";
import type { updateCurrencySettingsSchema } from "./schema";

export type TUpdateCurrencySettingsData = z.infer<
  typeof updateCurrencySettingsSchema
>;
