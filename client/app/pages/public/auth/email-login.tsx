import { OpsProvider } from "~/ops";
import { emailLoginPageOps } from "~/features/auth/ops/email-login";

export function meta() {
  return [{ title: "Email login" }];
}

export default function EmailLoginPage() {
  return (
    <OpsProvider store={emailLoginPageOps} />
  );
}
