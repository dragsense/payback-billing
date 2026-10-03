import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";
import { ImpersonateLanding } from "../view/impersonate-landing";

/** /auth/impersonate — "open business" new-tab landing. */
export const impersonatePageOps = createOps({
  id: "auth-impersonate",
  scope: "page",
  ops: pickOps(authOpsCore, {
    exchangeImpersonation: { component: ImpersonateLanding },
  }),
});
