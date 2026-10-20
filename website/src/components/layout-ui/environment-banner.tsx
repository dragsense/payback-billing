import { X } from "lucide-react";
import {
  getAppEnvironment,
  isNonProductionEnvironment,
  type AppEnvironment,
} from "@/lib/app-environment";
import { cn } from "@/lib/utils";

export const ENV_BANNER_HEIGHT_PX = 32;
export const ENV_BANNER_OFFSET_CLASS = "pt-8";

type NonProd = Exclude<AppEnvironment, "production">;

const LABEL: Record<NonProd, string> = {
  development: "Development",
  testing: "Testing",
  staging: "Staging",
};

const TONE: Record<
  NonProd,
  { bar: string; chip: string; wash: string; mark: string }
> = {
  development: {
    bar: "bg-gradient-to-r from-[#fca014]/95 via-amber-400/95 to-orange-400/95 text-[#1c1838]",
    chip: "bg-[#1800a0]/15 text-[#1800a0]",
    wash: "bg-[#fca014]/[0.05]",
    mark: "text-[#fca014]/25",
  },
  testing: {
    bar: "bg-gradient-to-r from-[#1800a0]/95 via-[#2a1ab8]/95 to-[#5a5fff]/95 text-white",
    chip: "bg-white/20 text-white",
    wash: "bg-[#1800a0]/[0.04]",
    mark: "text-[#1800a0]/20",
  },
  staging: {
    bar: "bg-gradient-to-r from-teal-800/95 via-teal-700/95 to-emerald-700/95 text-white",
    chip: "bg-white/15 text-white",
    wash: "bg-teal-600/[0.05]",
    mark: "text-teal-800/20",
  },
};

const GATEWAY_LINKS: { href: string; label: string }[] = [
  { href: "/hub/", label: "Hub" },
  { href: "/app/", label: "App" },
  { href: "/server/api/docs", label: "Scalar" },
  { href: "/server/api/health", label: "API" },
  { href: "/mailpit/", label: "Mailpit" },
];

/** Non-prod bar + overlay. Production → null. Matches client chrome. */
export function EnvironmentBanner({
  className,
  onClose,
}: {
  className?: string;
  /** Shows a close button on the bar; the caller hides the banner. */
  onClose?: () => void;
}) {
  const env = getAppEnvironment();
  if (!isNonProductionEnvironment(env)) return null;

  const tone = TONE[env];

  return (
    <>
      <div
        aria-hidden
        className={cn("pointer-events-none fixed inset-0 z-[90]", tone.wash)}
      >
        <div
          className={cn(
            "absolute end-1 bottom-1 select-none text-[clamp(0.5rem,8vw,1.5rem)] font-black tracking-[0.12em] uppercase",
            tone.mark,
          )}
        >
          {env}
        </div>
      </div>

      <div
        role="status"
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-[100] flex h-8 items-center justify-center gap-2 px-3 text-xs font-semibold shadow-sm",
          tone.bar,
          className,
        )}
      >
        <span
          className={cn(
            "rounded-md px-1.5 py-0.5 font-mono text-[0.65rem] font-bold uppercase",
            tone.chip,
          )}
        >
          {env}
        </span>
        <span className="truncate">{LABEL[env]} environment</span>
        <nav className="pointer-events-auto flex items-center gap-2">
          {GATEWAY_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              className="underline-offset-2 hover:underline"
              rel="noreferrer"
            >
              {item.label}
            </a>
          ))}
        </nav>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide environment bar"
            className="pointer-events-auto absolute end-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md opacity-70 transition hover:bg-black/10 hover:opacity-100"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </>
  );
}
