import { registerAs } from "@nestjs/config";

export type BullBoardConfig = {
  /** Env: BULL_BOARD_ENABLED (default true outside production). */
  enabled: boolean;
  /** Mount path (under Nest global prefix). Env: BULL_BOARD_ROUTE. */
  route: string;
  /** HTTP basic auth. Env: BULL_BOARD_USER / BULL_BOARD_PASSWORD (default admin/admin). */
  user?: string;
  password?: string;
};

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  return raw.toLowerCase() === "true";
}

/** Same default as config — use when wiring DynamicModules before DI. */
export function isBullBoardEnabled(): boolean {
  // Never mounted without its basic-auth login — an open queue board would
  // expose every job's payload to anyone who finds the path.
  if (!process.env.BULL_BOARD_USER || !process.env.BULL_BOARD_PASSWORD) {
    return false;
  }
  return parseBool(
    process.env.BULL_BOARD_ENABLED,
    process.env.NODE_ENV !== "production",
  );
}

export default registerAs("bullBoard", (): BullBoardConfig => ({
  enabled: isBullBoardEnabled(),
  route: process.env.BULL_BOARD_ROUTE ?? "/queues",
  user: process.env.BULL_BOARD_USER || "admin",
  password: process.env.BULL_BOARD_PASSWORD || "admin",
}));
