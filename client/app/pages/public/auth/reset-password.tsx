import { OpsProvider } from "~/ops";
import { resetPasswordPageOps } from "~/features/auth/ops/reset-password";

export function meta() {
  return [{ title: "Reset password" }];
}

export default function ResetPasswordPage() {
  return <OpsProvider store={resetPasswordPageOps} />;
}
