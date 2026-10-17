import type { z } from "zod";
import type { currencySettingsSchema } from "./schema";

export interface ICurrencySettings extends z.infer<typeof currencySettingsSchema> {}
