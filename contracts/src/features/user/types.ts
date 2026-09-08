import type { z } from "zod";
import type {
  changePasswordSchema,
  createUserSchema,
  updateUserSchema,
} from "./schema.js";

export type TCreateUserData = z.infer<typeof createUserSchema>;
export type TUpdateUserData = z.infer<typeof updateUserSchema>;
export type TChangePasswordData = z.infer<typeof changePasswordSchema>;


export type TUserCredentials = {
  email: string;
  password: string;
};