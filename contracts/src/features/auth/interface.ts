import type { z } from "zod";
import {
  authUserSchema,
  csrfTokenResponseSchema,
  impersonationLinkSchema,
  loginResponseSchema,
  otpChallengeSchema,
} from "./schema";

/** Response / entity interfaces (value imports so `z.infer` stays resolvable). */
export interface IAuthUser extends z.infer<typeof authUserSchema> {}

export interface ILoginResponse extends z.infer<typeof loginResponseSchema> {}

export interface IOtpChallenge extends z.infer<typeof otpChallengeSchema> {}

export interface ICsrfTokenResponse
  extends z.infer<typeof csrfTokenResponseSchema> {}

export interface IImpersonationLink
  extends z.infer<typeof impersonationLinkSchema> {}
