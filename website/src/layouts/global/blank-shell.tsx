import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  ENV_BANNER_HEIGHT_PX,
  ENV_BANNER_OFFSET_CLASS,
  EnvironmentBanner,
} from "@/components/layout-ui";
import {
  getAppEnvironment,
  isNonProductionEnvironment,
} from "@/lib/app-environment";
import { cn } from "@/lib/utils";

const ENV_BAR_DISMISSED_KEY = "payback:env-bar-dismissed";

export type BlankShellProps = {
  children: ReactNode;
  className?: string;
};

/** Outermost shell — env banner + content offset. */
export function BlankShell({ children, className }: BlankShellProps) {
  // The bar can be closed for the rest of the browser session.
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(ENV_BAR_DISMISSED_KEY) === "1");
    } catch {
      // Storage unavailable: the bar simply stays.
    }
  }, []);
  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(ENV_BAR_DISMISSED_KEY, "1");
    } catch {
      // Storage unavailable: hidden until reload.
    }
  };
  const showEnv = isNonProductionEnvironment(getAppEnvironment()) && !dismissed;

  return (
    <div
      className={cn("relative flex min-h-dvh flex-col", className)}
      style={
        showEnv
          ? ({
              "--env-banner-height": `${ENV_BANNER_HEIGHT_PX}px`,
            } as CSSProperties)
          : undefined
      }
    >
      {showEnv ? <EnvironmentBanner onClose={dismiss} /> : null}
      <div
        className={cn(
          // clip, not hidden: no scroll container here, so the header can stick.
          "relative flex min-h-0 flex-1 flex-col overflow-x-clip",
          showEnv && ENV_BANNER_OFFSET_CLASS,
        )}
      >
        {children}
      </div>
    </div>
  );
}
