import { z } from "zod";
import { field } from "../../lib/field-meta";
import { ESubscriptionFeatures } from "../subscription/enum.js";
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

/**
 * POST /auth/businesses/:businessId/reset-password — platform owner sets a
 * new login password for a business owner (no current password needed).
 */
export const resetBusinessPasswordSchema = z
  .object({
    newPassword: field(
      z.string().min(8, "Password must be at least 8 characters"),
      {
        type: "password",
        label: "New password",
        required: true,
        order: 1,
      },
    ),
    confirmPassword: field(z.string().min(8), {
      type: "password",
      label: "Confirm password",
      required: true,
      order: 2,
    }),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const authUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  level: z.number().int(),
  isActive: z.boolean(),
  /** Signed-in user's business's active plan features (empty for platform owner — unrestricted). */
  subscriptionFeatures: z.array(z.nativeEnum(ESubscriptionFeatures)).default([]),
  /** The signed-in user's business (null for platform owner) — for business-scoped pages like branding. */
  businessId: z.string().uuid().nullable().default(null),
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

/**
 * "Open business" response — a short-lived login link on the business's own
 * host. The SPA opens it in a new tab so the caller's session stays intact.
 */
export const impersonationLinkSchema = z.object({
  redirectUrl: z.string().url(),
});

/** POST /auth/impersonate/exchange — trade the link's token for a session. */
export const impersonationExchangeSchema = z.object({
  token: z.string().min(1),
});
