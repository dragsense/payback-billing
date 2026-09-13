import type { z } from "zod";
import type {
  loginSchema,
  emailLoginSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  resendOtpSchema,
  resetPasswordWithOtpSchema,
  resetBusinessPasswordSchema,
  impersonationExchangeSchema,
} from "./schema";

export type TLoginData = z.infer<typeof loginSchema>;
export type TEmailLoginData = z.infer<typeof emailLoginSchema>;
export type TForgotPasswordData = z.infer<typeof forgotPasswordSchema>;
export type TVerifyOtpData = z.infer<typeof verifyOtpSchema>;
export type TResendOtpData = z.infer<typeof resendOtpSchema>;
export type TResetPasswordWithOtpData = z.infer<
  typeof resetPasswordWithOtpSchema
>;
export type TResetBusinessPasswordData = z.infer<
  typeof resetBusinessPasswordSchema
>;
export type TImpersonationExchangeData = z.infer<
  typeof impersonationExchangeSchema
>;
