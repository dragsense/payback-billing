import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Config } from "@react-router/dev/config";

function isTruthySsr(raw: string | undefined): boolean | undefined {
  if (raw == null || raw === "") return undefined;
  const v = raw.trim().toLowerCase();
  if (v === "true") return true;
  if (v === "false") return false;
  return undefined;
}

function clientEnvPath(): string | null {
  const candidates = [
    process.env.ENV_FILE,
    "/app/env/client.env",
    resolve(process.cwd(), "../env/client.env"),
    resolve(process.cwd(), "env/client.env"),
  ].filter((p): p is string => Boolean(p));
  for (const file of candidates) {
    if (existsSync(file)) return file;
  }
  return null;
}

function resolveClientSsr(): boolean {
  const fromEnv = isTruthySsr(process.env.CLIENT_SSR);
  if (fromEnv !== undefined) return fromEnv;

  const file = clientEnvPath();
  if (!file) return false;
  try {
    const m = readFileSync(file, "utf8").match(/^\s*CLIENT_SSR\s*=\s*(.+)$/m);
    return isTruthySsr(m?.[1]) ?? false;
  } catch {
    return false;
  }
}

export default {
  ssr: resolveClientSsr(),
  appDirectory: "app",
  basename: "/app",
} satisfies Config;
