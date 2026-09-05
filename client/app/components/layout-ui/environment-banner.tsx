import { useI18n } from "~/hooks";
import {
  getAppEnvironment,
  isNonProductionEnvironment,
  type AppEnvironment,
} from "~/lib/app-environment";
import { cn } from "~/lib/utils";
import type { TranslationKey } from "~/locales";

export const ENV_BANNER_HEIGHT_PX = 32;
export const ENV_BANNER_OFFSET_CLASS = "pt-8";

type NonProd = Exclude<AppEnvironment, "production">;

const LABEL_KEYS: Record<NonProd, TranslationKey> = {
  development: "env.development",
  testing: "env.testing",
  staging: "env.staging",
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

const GATEWAY_LINKS: { href: string; labelKey: TranslationKey }[] = [
  { href: "/hub/", labelKey: "env.links.hub" },
  { href: "/", labelKey: "env.links.website" },
  { href: "/server/api/docs", labelKey: "env.links.scalar" },
  { href: "/server/api/health", labelKey: "env.links.api" },
  { href: "/mailpit/", labelKey: "env.links.mailpit" },
];

/** Non-prod bar + overlay. Production → null. */
export function EnvironmentBanner({ className }: { className?: string }) {
  const { t } = useI18n();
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
        <span className="truncate">
          {t("env.banner", { name: t(LABEL_KEYS[env]) })}
        </span>
        <nav className="pointer-events-auto flex items-center gap-2">
          {GATEWAY_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              className="underline-offset-2 hover:underline"
              rel="noreferrer"
            >
              {t(item.labelKey)}
            </a>
          ))}
        </nav>
      </div>
    </>
  );
}
