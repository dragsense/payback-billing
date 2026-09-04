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
  /** API origin (gateway `/server`). */
  apiUrl: string;
};

export function getAppConfig(): AppConfig {
  return {
    name: import.meta.env.VITE_APP_NAME ?? "Payback Billing",
    initial: import.meta.env.VITE_APP_INITIAL ?? "PB",
    logoMark: withAppBasename("/logo-mark.png"),
    logo: withAppBasename("/logo.png"),
    apiUrl: (import.meta.env.VITE_API_URL ?? "/server").replace(/\/$/, ""),
  };
}
