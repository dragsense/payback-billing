import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";
import { TwoFactorForm } from "../form/two-factor-form";

/** /two-factor — second step of a sign-in. */
export const twoFactorPageOps = createOps({
  id: "auth-two-factor",
  scope: "page",
  ops: [
    pickOps(authOpsCore, { verifyTwoFactor: { component: TwoFactorForm } }),
    pickOps(authOpsCore, ["sendTwoFactorEmail"]),
  ],
});
