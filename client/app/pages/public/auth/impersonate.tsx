import { OpsProvider } from "~/ops";
import { impersonatePageOps } from "~/features/auth/ops/impersonate";

export function meta() {
  return [{ title: "Opening business" }];
}

export default function ImpersonatePage() {
  return <OpsProvider store={impersonatePageOps} />;
}
