import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";
import { ForgotPasswordForm } from "../form";

/** /forgot-password — request OTP (no reset link). */
export const forgotPasswordPageOps = createOps({
  id: "auth-forgot-password",
  scope: "page",
  ops: pickOps(authOpsCore, { forgotPassword: {
    component: ForgotPasswordForm
  } }),
});
