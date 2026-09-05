import { OpsProvider } from "~/ops";
import { accountPageOps } from "~/features/account";

export function meta() {
  return [{ title: "Account" }];
}

export default function AccountRoute() {
  return <OpsProvider store={accountPageOps} />;
}
