import { z } from "zod";
import { field } from "../../lib/field-meta";
import { ESubscriptionFeatures } from "../subscription/enum.js";
import { EUserGender } from "../user/enum.js";
import { EOtpPurpose } from "./enum";

export const loginSchema = z.object({
  email: field(z.string().email("Invalid email"), {
    type: "email",
    label: "Email",
    required: true,
    order: 1,
  }),
  password: field(z.string().min(1, "Password required"), {
    type: "password",
    label: "Password",
    required: true,
    order: 2,
  }),
});

export const emailLoginSchema = z.object({
  email: field(z.string().email("Invalid email"), {
    type: "email",
    label: "Email",
    required: true,
    order: 1,
  }),
});

export const forgotPasswordSchema = z.object({
  email: field(z.string().email("Invalid email"), {
    type: "email",
    label: "Email",
    required: true,
    order: 1,
  }),
});

/** `POST /auth/resend-otp` — new code for an open challenge. */
export const resendOtpSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge"),
});

export const verifyOtpSchema = z.object({
  challengeId: field(z.string().uuid("Invalid challenge"), {
    type: "hidden",
    order: 1,
  }),
  code: field(z.string().min(4).max(10), {
    type: "text",
    label: "Code",
    required: true,
    order: 2,
  }),
});

/** POST /auth/reset-password — OTP only (no reset link). */
export const resetPasswordWithOtpSchema = z.object({
  challengeId: field(z.string().uuid("Invalid challenge"), {
    type: "hidden",
    order: 1,
  }),
  code: field(z.string().min(4).max(10), {
    type: "text",
    label: "Code",
    required: true,
    order: 2,
  }),
  password: field(z.string().min(8, "Password must be at least 8 characters"), {
    type: "password",
    label: "New password",
    required: true,
    order: 3,
  }),
});

export const authUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  level: z.number().int(),
  isActive: z.boolean(),
  /** Personal details shown and edited on the account page. */
  gender: z.nativeEnum(EUserGender).nullable().default(null),
  /** `YYYY-MM-DD`. */
  dateOfBirth: z.string().nullable().default(null),
  /** Signed-in user's business's active plan features (empty for platform owner — unrestricted). */
  subscriptionFeatures: z.array(z.nativeEnum(ESubscriptionFeatures)).default([]),
  /** The signed-in user's business (null for platform owner) — for business-scoped pages like branding. */
  businessId: z.string().uuid().nullable().default(null),
  /**
   * Every permission name the user holds (`resource:action`, with `*`
   * wildcards) — direct grants, level privileges and roles. Sent for the
   * signed-in user only, so the client can hide what the server would refuse.
   */
  permissions: z.array(z.string()).default([]),
});

/** Moon-shaped login JSON — access JWT is cookie-only, not in the body. */
export const loginResponseSchema = z.object({
  user: authUserSchema,
  message: z.string().optional(),
  csrfToken: z.string().optional(),
});

export const otpChallengeSchema = z.object({
  challengeId: z.string().uuid(),
  purpose: z.nativeEnum(EOtpPurpose),
  expiresAt: z.string(),
  message: z.string(),
});

export const csrfTokenResponseSchema = z.object({
  csrfToken: z.string(),
});

/** POST /auth/impersonate/exchange — trade the link's token for a session. */
export const impersonationExchangeSchema = z.object({
  token: z.string().min(1),
});
