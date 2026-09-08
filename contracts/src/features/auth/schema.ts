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
  /** Signed-in user's business's active plan features (empty for platform owner — unrestricted). */
  subscriptionFeatures: z.array(z.nativeEnum(ESubscriptionFeatures)).default([]),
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
