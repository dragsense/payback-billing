import { OpsProvider } from "~/ops";
import { loginPageOps } from "~/features/auth/ops/login";

export function meta() {
  return [{ title: "Login" }];
}

export default function LoginPage() {
  return (
    <OpsProvider store={loginPageOps} />
  );
}
