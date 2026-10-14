import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";
import {EmailLoginForm} from "../form/email-login-form";

/** /email-login — passwordless OTP. */
export const emailLoginPageOps = createOps({
  id: "auth-email-login",
  scope: "page",
  ops: pickOps(authOpsCore, { emailLogin: {
    component: EmailLoginForm
  } }),
});
