import type { CSSProperties, ReactNode } from "react";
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

export type BlankShellProps = {
  children: ReactNode;
  className?: string;
};

/** Outermost shell — env banner + content offset. */
export function BlankShell({ children, className }: BlankShellProps) {
  const showEnv = isNonProductionEnvironment(getAppEnvironment());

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
      <EnvironmentBanner />
      <div
        className={cn(
          "relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto",
          showEnv && ENV_BANNER_OFFSET_CLASS,
        )}
      >
        {children}
      </div>
    </div>
  );
}
