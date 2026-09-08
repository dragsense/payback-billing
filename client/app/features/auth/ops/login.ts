import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "./core";
import { LoginForm } from "../form";

/** `/` (login) — sign-in form. */
export const loginPageOps = createOps({
  id: "auth-login",
  scope: "page",
  ops: pickOps(authOpsCore, { login: {
    component: LoginForm,
  } }),
});
