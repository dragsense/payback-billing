import { SetMetadata } from "@nestjs/common";

/**
 * Document that a route must not require CSRF (webhooks, etc.).
 * Enforcement is via `securitySkip.csrfSkipPaths` — keep path listed there.
 */
export const SKIP_CSRF_KEY = "skipCsrf";
export const SkipCsrf = () => SetMetadata(SKIP_CSRF_KEY, true);
