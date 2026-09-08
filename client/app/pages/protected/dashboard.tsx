export function meta() {
  return [{ title: "Dashboard" }];
}

/** Never renders — `access-guard.tsx` redirects `/dashboard` to the user's own dashboard path first. */
export default function DashboardRoute() {
  return null;
}
