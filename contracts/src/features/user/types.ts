import type { z } from "zod";
import type {
  changePasswordSchema,
  createPlatformOwnerSchema,
  updateMeSchema,
} from "./schema.js";

export type TCreatePlatformOwnerData = z.infer<typeof createPlatformOwnerSchema>;
export type TUpdateMeData = z.infer<typeof updateMeSchema>;
export type TChangePasswordData = z.infer<typeof changePasswordSchema>;
