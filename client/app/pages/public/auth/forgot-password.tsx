import { OpsProvider } from "~/ops";
import { forgotPasswordPageOps } from "~/features/auth/ops/forgot-password";

export function meta() {
  return [{ title: "Forgot password" }];
}

export default function ForgotPasswordPage() {
  return <OpsProvider store={forgotPasswordPageOps} />;
}
