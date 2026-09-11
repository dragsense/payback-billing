import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";
import { ResetPasswordForm } from "../form";

/** /reset-password — OTP + new password. */
export const resetPasswordPageOps = createOps({
  id: "auth-reset-password",
  scope: "page",
  ops: {
    ...pickOps(authOpsCore, { resetPassword: { component: ResetPasswordForm } }),
    ...pickOps(authOpsCore, ["resendOtp"]),
  },
});
