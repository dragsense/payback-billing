import { OpsProvider } from "~/ops";
import { twoFactorPageOps } from "~/features/auth";

export function meta() {
  return [{ title: "Two-step verification" }];
}

export default function TwoFactorPage() {
  return <OpsProvider store={twoFactorPageOps} />;
}
