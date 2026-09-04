import { Button } from "@/components/ui";
import { getDashboardUrl, getLoginUrl } from "@/config";
import { cn } from "@/lib/utils";
import { useSession } from "../hooks";

/** Header CTA — login when signed out, dashboard when session exists. */
export function AuthButton() {
  const { signedIn, isLoading } = useSession();

  const href = signedIn ? getDashboardUrl() : getLoginUrl();
  const label = isLoading ? "…" : signedIn ? "Dashboard" : "Login";

  return (
    <Button
      asChild
      size="sm"
      className={cn(
        "h-[2.15rem] min-w-[5.5rem] px-3.5 text-[0.88rem] font-semibold",
        isLoading && "pointer-events-none opacity-70",
      )}
    >
      <a href={isLoading ? undefined : href} aria-disabled={isLoading}>
        {label}
      </a>
    </Button>
  );
}
