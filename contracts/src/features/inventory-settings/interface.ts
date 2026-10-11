import type { z } from "zod";
import type { inventorySettingsSchema } from "./schema";

export interface IInventorySettings
  extends z.infer<typeof inventorySettingsSchema> {}
