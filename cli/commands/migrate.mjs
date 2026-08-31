import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { repoRoot } from "../lib/guard.mjs";

export async function migrateCmd() {
  const pkg = resolve(repoRoot(), "server/package.json");
  if (!existsSync(pkg)) {
    throw new Error("Server is not set up yet");
  }
  throw new Error("Migrate waits until the server package exists");
}
