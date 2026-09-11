import { ImpersonateLanding } from "~/features/auth/view/impersonate-landing";

export function meta() {
  return [{ title: "Opening business" }];
}

export default function ImpersonatePage() {
  return <ImpersonateLanding />;
}
