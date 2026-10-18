import type { z } from "zod";
import {
  authUserSchema,
  csrfTokenResponseSchema,
  loginResponseSchema,
  otpChallengeSchema,
  totpSetupResponseSchema,
  twoFactorChallengeSchema,
  twoFactorStatusSchema,
  twoFactorUpdateResponseSchema,
  trustedDeviceSchema,
  trustedDevicesResponseSchema,
} from "./schema";

/** Response / entity interfaces (value imports so `z.infer` stays resolvable). */
export interface IAuthUser extends z.infer<typeof authUserSchema> {}

export interface ILoginResponse extends z.infer<typeof loginResponseSchema> {}

export interface IOtpChallenge extends z.infer<typeof otpChallengeSchema> {}

export interface ICsrfTokenResponse
  extends z.infer<typeof csrfTokenResponseSchema> {}

export interface ITwoFactorChallenge
  extends z.infer<typeof twoFactorChallengeSchema> {}

export interface ITwoFactorStatus
  extends z.infer<typeof twoFactorStatusSchema> {}

export interface ITotpSetupResponse
  extends z.infer<typeof totpSetupResponseSchema> {}

export interface ITwoFactorUpdateResponse
  extends z.infer<typeof twoFactorUpdateResponseSchema> {}

export interface ITrustedDevice extends z.infer<typeof trustedDeviceSchema> {}

export interface ITrustedDevicesResponse
  extends z.infer<typeof trustedDevicesResponseSchema> {}
