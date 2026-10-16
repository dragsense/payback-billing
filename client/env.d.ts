/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_APP_ENV?: string;
  readonly VITE_APP_NAME?: string;
  /** The platform domain — the same value as the server's PLATFORM_DOMAIN. */
  readonly VITE_PLATFORM_DOMAIN?: string;
  readonly VITE_APP_INITIAL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
