import type { z } from "zod";
import type {
  loginSchema,
  emailLoginSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  resetPasswordWithOtpSchema,
} from "./schema";

export type TLoginData = z.infer<typeof loginSchema>;
export type TEmailLoginData = z.infer<typeof emailLoginSchema>;
export type TForgotPasswordData = z.infer<typeof forgotPasswordSchema>;
export type TVerifyOtpData = z.infer<typeof verifyOtpSchema>;
export type TResetPasswordWithOtpData = z.infer<
  typeof resetPasswordWithOtpSchema
>;
