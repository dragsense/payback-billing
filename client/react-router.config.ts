import type { Config } from "@react-router/dev/config";

/** SPA only — do not enable React Router SSR for this client. */
export default {
  ssr: false,
  appDirectory: "app",
  // Must align with Vite `base: "/app/"` (trailing slash) so critical CSS resolves.
  basename: "/app/",
} satisfies Config;
