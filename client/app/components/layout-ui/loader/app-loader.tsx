import { cn } from "~/lib/utils";
import { BrandLogo, useBrandName } from "../brand-logo";

export type AppLoaderProps = {
  /** App / product name under the mark. */
  title?: string;
  /** Status line under the dots. */
  message?: string;
  className?: string;
};

/**
 * Full-viewport branded loader — used by route guards + hydrate fallback.
 * No context hooks: safe before Theme providers mount. On a business portal
 * it carries that business's logo, name and colours.
 */
export function AppLoader({
  title,
  message = "Loading…",
  className,
}: AppLoaderProps) {
  const brandName = useBrandName();
  const name = title ?? brandName;

  return (
    <div
      className={cn(
        "relative flex min-h-screen items-center justify-center overflow-hidden bg-background",
        className,
      )}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={message}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-secondary/10"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[48px_48px] opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      />

      <div className="relative flex flex-col items-center gap-7 px-6">
        <div className="relative flex size-20 items-center justify-center">
          <span
            aria-hidden
            className="app-loader-ring absolute inset-0 rounded-[1.35rem] border border-primary/25"
          />
          <span
            aria-hidden
            className="app-loader-orbit absolute inset-[-6px] rounded-[1.6rem] border border-transparent border-t-primary/70 border-r-primary/20"
          />
          <span className="app-loader-mark relative flex size-14 items-center justify-center rounded-2xl bg-card p-2 shadow-lg shadow-primary/25 ring-1 ring-border">
            <BrandLogo
              width={40}
              height={48}
              className="h-10 w-auto object-contain"
            />
          </span>
        </div>

        <div className="flex flex-col items-center gap-3 text-center">
          <p className="app-loader-title font-heading text-lg font-semibold tracking-tight text-foreground">
            {/* Holds the line while the name is not known yet. */}
            {name ?? " "}
          </p>
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="app-loader-dot size-1.5 rounded-full bg-primary" />
            <span className="app-loader-dot app-loader-dot-delay-1 size-1.5 rounded-full bg-primary" />
            <span className="app-loader-dot app-loader-dot-delay-2 size-1.5 rounded-full bg-primary" />
          </div>
          <p className="text-xs text-muted-foreground">{message}</p>
        </div>
      </div>
    </div>
  );
}
