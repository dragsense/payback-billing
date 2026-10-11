import type { z } from "zod";
import type { createProfileSchema, updateProfileSchema } from "./schema";

export type TCreateProfileData = z.input<typeof createProfileSchema>;
export type TUpdateProfileData = z.input<typeof updateProfileSchema>;
