import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";

/** /forgot-password — request OTP (no reset link). */
export const forgotPasswordPageOps = createOps({
  id: "auth-forgot-password",
  scope: "page",
  ops: pickOps(authOpsCore, { forgotPassword: true }),
});
