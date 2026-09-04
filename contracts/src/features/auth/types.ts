import type { z } from "zod";
import type {
  loginSchema,
  emailLoginSchema,
  verifyOtpSchema,
} from "./schema";

export type TLoginData = z.infer<typeof loginSchema>;
export type TEmailLoginData = z.infer<typeof emailLoginSchema>;
export type TVerifyOtpData = z.infer<typeof verifyOtpSchema>;
