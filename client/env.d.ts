/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_APP_ENV?: string;
  readonly VITE_APP_NAME?: string;
  /** The platform domain — the same value as the server's PLATFORM_DOMAIN. */
  readonly VITE_PLATFORM_DOMAIN?: string;
  readonly VITE_APP_INITIAL?: string;
  /** Technical support address shown on sign-in and the business portal. */
  readonly VITE_SUPPORT_EMAIL?: string;
  readonly VITE_IDLE_LOGOUT_MINUTES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
