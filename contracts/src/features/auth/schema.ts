import { z } from "zod";
import { EOtpPurpose } from "./enum";

export const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password required"),
});

export const emailLoginSchema = z.object({
  email: z.string().email("Invalid email"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email"),
});

export const verifyOtpSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge"),
  code: z.string().min(4).max(10),
});

/** POST /auth/reset-password — OTP only (no reset link). */
export const resetPasswordWithOtpSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge"),
  code: z.string().min(4).max(10),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const authUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  level: z.number().int(),
  isActive: z.boolean(),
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
