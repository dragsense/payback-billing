import type { z } from "zod";
import type { updateInventorySettingsSchema } from "./schema";

export type TUpdateInventorySettingsData = z.infer<
  typeof updateInventorySettingsSchema
>;
