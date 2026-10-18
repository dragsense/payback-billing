import { z } from "zod";
import { field } from "../../lib/field-meta";
import { ESubscriptionFeatures } from "../subscription/enum";
import { EUserGender } from "../user/enum";
import { EOtpPurpose, ETwoFactorMethod } from "./enum";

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

/** A method a user turns on — recovery codes come with them, not on their own. */
export const twoFactorLoginMethodSchema = z.enum([
  ETwoFactorMethod.EMAIL,
  ETwoFactorMethod.TOTP,
]);

/**
 * `POST /auth/login` when the user has two-factor on: no session yet, only
 * this challenge. Its id opens nothing but the `/auth/2fa` login steps.
 */
export const twoFactorChallengeSchema = z.object({
  twoFactorRequired: z.literal(true),
  challengeId: z.string().uuid(),
  /** Methods the user has on — a recovery code is accepted as well. */
  methods: z.array(twoFactorLoginMethodSchema),
  preferredMethod: twoFactorLoginMethodSchema.nullable(),
  expiresAt: z.string(),
  /** Masked inbox the email code goes to, e.g. `j***@acme.com`. */
  emailHint: z.string().nullable(),
  /** Days "remember this device" lasts for this user — 0 hides the option. */
  rememberDeviceDays: z.number().int(),
});

/** `POST /auth/2fa/email` — send (or resend) a challenge's email code. */
export const sendTwoFactorEmailSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge"),
});

/** `POST /auth/2fa/verify` — finish a sign-in. */
export const verifyTwoFactorSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge"),
  method: z.nativeEnum(ETwoFactorMethod),
  code: z.string().trim().min(6, "Enter the code").max(20),
  /** Skip the second step on this browser for the user's remember period. */
  rememberDevice: z.boolean().optional(),
});

/** A user's two-factor settings — never the secret itself. */
export const twoFactorStatusSchema = z.object({
  emailOtpEnabled: z.boolean(),
  totpEnabled: z.boolean(),
  preferredMethod: twoFactorLoginMethodSchema.nullable(),
  emailOtpEnabledAt: z.string().nullable(),
  totpEnabledAt: z.string().nullable(),
  /** Unused backup codes left. */
  recoveryCodesRemaining: z.number().int(),
});

/** Fresh password check before a security change. */
export const confirmPasswordSchema = z.object({
  currentPassword: field(z.string().min(1, "Password required"), {
    type: "password",
    label: "Current password",
    required: true,
    order: 1,
  }),
});

/** `POST /auth/2fa/totp/setup` — a pending secret to scan; on only after confirm. */
export const totpSetupResponseSchema = z.object({
  otpauthUri: z.string(),
  /** PNG data URL of `otpauthUri`. */
  qrCodeDataUrl: z.string(),
  /** Base32 secret for typing in by hand. */
  secret: z.string(),
});

/** `POST /auth/2fa/totp/confirm` — the app's first code turns TOTP on. */
export const confirmTotpSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

/** `POST /auth/2fa/email/confirm` — the code `/auth/2fa/email/setup` sent. */
export const confirmEmailOtpSchema = z.object({
  challengeId: z.string().uuid("Invalid challenge"),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

/**
 * A change that may hand out backup codes — returned once, when the first
 * method goes on or on regenerate; only their hashes are kept.
 */
export const twoFactorUpdateResponseSchema = z.object({
  status: twoFactorStatusSchema,
  recoveryCodes: z.array(z.string()).nullable(),
});

/** `PATCH /auth/2fa/preferred`. */
export const setPreferredTwoFactorSchema = z.object({
  method: twoFactorLoginMethodSchema,
});

/** `POST /auth/2fa/disable` — turn one method off. */
export const disableTwoFactorSchema = confirmPasswordSchema.extend({
  method: twoFactorLoginMethodSchema,
});

/**
 * An operator (platform owner, business owner) switching another account's
 * method. Email can be turned on for them; TOTP only off — it needs the
 * person's own device. Confirmed with the operator's own password.
 */
export const operatorTwoFactorSchema = confirmPasswordSchema.extend({
  method: twoFactorLoginMethodSchema,
  enabled: z.boolean(),
});

/** How long "remember this device" lasts — 0 switches it off. */
export const TRUSTED_DEVICE_DAY_OPTIONS = [0, 7, 14, 30, 60, 90] as const;
export const DEFAULT_TRUSTED_DEVICE_DAYS = 30;

/** A browser that may skip the second step until `expiresAt`. */
export const trustedDeviceSchema = z.object({
  id: z.string().uuid(),
  deviceName: z.string().nullable(),
  ipAddress: z.string().nullable(),
  createdAt: z.string(),
  lastUsedAt: z.string(),
  expiresAt: z.string(),
  /** The browser making this request. */
  current: z.boolean(),
});

/** `GET /auth/trusted-devices`. */
export const trustedDevicesResponseSchema = z.object({
  rememberDays: z.number().int(),
  devices: z.array(trustedDeviceSchema),
});

/** `PATCH /auth/trusted-devices/settings`. */
export const trustedDeviceSettingsSchema = z.object({
  rememberDays: z
    .number()
    .int()
    .refine(
      (days) => (TRUSTED_DEVICE_DAY_OPTIONS as readonly number[]).includes(days),
      "Pick one of the offered periods",
    ),
});
