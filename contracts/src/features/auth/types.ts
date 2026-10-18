import type { z } from "zod";
import type {
  loginSchema,
  emailLoginSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  resendOtpSchema,
  resetPasswordWithOtpSchema,
  impersonationExchangeSchema,
  sendTwoFactorEmailSchema,
  verifyTwoFactorSchema,
  confirmPasswordSchema,
  confirmTotpSchema,
  confirmEmailOtpSchema,
  setPreferredTwoFactorSchema,
  disableTwoFactorSchema,
  operatorTwoFactorSchema,
  twoFactorLoginMethodSchema,
  trustedDeviceSettingsSchema,
} from "./schema";
import type { ILoginResponse, ITwoFactorChallenge } from "./interface";

export type TLoginData = z.infer<typeof loginSchema>;
export type TEmailLoginData = z.infer<typeof emailLoginSchema>;
export type TForgotPasswordData = z.infer<typeof forgotPasswordSchema>;
export type TVerifyOtpData = z.infer<typeof verifyOtpSchema>;
export type TResendOtpData = z.infer<typeof resendOtpSchema>;
export type TResetPasswordWithOtpData = z.infer<
  typeof resetPasswordWithOtpSchema
>;
export type TImpersonationExchangeData = z.infer<
  typeof impersonationExchangeSchema
>;
export type TSendTwoFactorEmailData = z.infer<typeof sendTwoFactorEmailSchema>;
export type TVerifyTwoFactorData = z.infer<typeof verifyTwoFactorSchema>;
export type TConfirmPasswordData = z.infer<typeof confirmPasswordSchema>;
export type TConfirmTotpData = z.infer<typeof confirmTotpSchema>;
export type TConfirmEmailOtpData = z.infer<typeof confirmEmailOtpSchema>;
export type TSetPreferredTwoFactorData = z.infer<
  typeof setPreferredTwoFactorSchema
>;
export type TDisableTwoFactorData = z.infer<typeof disableTwoFactorSchema>;
export type TOperatorTwoFactorData = z.infer<typeof operatorTwoFactorSchema>;
export type TTwoFactorLoginMethod = z.infer<typeof twoFactorLoginMethodSchema>;
export type TTrustedDeviceSettingsData = z.infer<
  typeof trustedDeviceSettingsSchema
>;

/** `POST /auth/login` — a session, or the second step when two-factor is on. */
export type TLoginResult = ILoginResponse | ITwoFactorChallenge;
