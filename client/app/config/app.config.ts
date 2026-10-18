/**
 * Overall app settings (VITE_*) — brand, public assets, API origin.
 * Prefer `getAppConfig()` over raw `import.meta.env` / asset imports in UI.
 */
import { withAppBasename } from "~/lib/app-base";

export type AppConfig = {
  name: string;
  /** Short mark for loaders / fallbacks (e.g. "PB"). */
  initial: string;
  /** Compact mark — `public/logo-mark.png` under `/app`. */
  logoMark: string;
  /** Full logo — `public/logo.png` under `/app`. */
  logo: string;
  /** API origin (gateway `/server/api`). */
  apiUrl: string;
  /** Bull Board UI (gateway `/server/api/queues`). */
  queuesUrl: string;
  /** Technical support address (`VITE_SUPPORT_EMAIL`); empty hides it. */
  supportEmail: string;
  /** The platform's own domain — any other host is a business's. */
  platformDomain: string;
  /** Production builds sign out after this many idle minutes; 0 = never. */
  idleLogoutMinutes: number;
};

export function getAppConfig(): AppConfig {
  const apiUrl = (import.meta.env.VITE_API_URL ?? "/server/api").replace(
    /\/$/,
    "",
  );
  const queuesUrl = (
    import.meta.env.VITE_QUEUES_URL ?? `${apiUrl}/queues`
  ).replace(/\/$/, "");

  return {
    name: import.meta.env.VITE_APP_NAME ?? "Payback Billing",
    initial: import.meta.env.VITE_APP_INITIAL ?? "PB",
    logoMark: withAppBasename("/logo-mark.png"),
    logo: withAppBasename("/logo.png"),
    apiUrl,
    supportEmail: (import.meta.env.VITE_SUPPORT_EMAIL ?? "").trim(),
    queuesUrl,
    platformDomain: (import.meta.env.VITE_PLATFORM_DOMAIN ?? "localhost")
      .trim()
      .toLowerCase(),
    idleLogoutMinutes: Number(import.meta.env.VITE_IDLE_LOGOUT_MINUTES ?? 15) || 0,
  };
}
