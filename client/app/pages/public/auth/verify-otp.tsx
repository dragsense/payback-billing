import { OpsProvider } from "~/ops";
import { verifyOtpPageOps } from "~/features/auth/ops/verify-otp";

export function meta() {
  return [{ title: "Verify code" }];
}

export default function VerifyOtpPage() {
  return (
    <OpsProvider store={verifyOtpPageOps} />
  );
}
