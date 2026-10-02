import type { z } from "zod";
import type {
  changePasswordSchema,
  setUserPasswordSchema,
  createUserSchema,
  ownerRefSchema,
  updateUserSchema,
  userListQuerySchema,
} from "./schema.js";

export type TUserListQuery = z.infer<typeof userListQuerySchema>;

export type TCreateUserData = z.infer<typeof createUserSchema>;
export type TUpdateUserData = z.infer<typeof updateUserSchema>;
export type TOwnerRefData = z.infer<typeof ownerRefSchema>;
export type TChangePasswordData = z.infer<typeof changePasswordSchema>;


export type TUserCredentials = {
  email: string;
  password: string;
};
export type TSetUserPasswordData = z.infer<typeof setUserPasswordSchema>;
