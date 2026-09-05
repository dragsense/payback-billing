import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { c } from "../lib/color.mjs";
import { repoRoot, run } from "../lib/guard.mjs";

export async function migrateCmd() {
  const pkg = resolve(repoRoot(), "server/package.json");
  if (!existsSync(pkg)) {
    throw new Error("Server is not set up yet");
  }
  const dataSource = resolve(
    repoRoot(),
    "server/src/database/data-source.ts",
  );
  if (!existsSync(dataSource)) {
    throw new Error("Missing server/src/database/data-source.ts");
  }

  console.log(`${c.cyan}migrate${c.reset}  TypeORM migration:run`);
  await run("pnpm", ["--filter", "@payback-billing/server", "migration:run"], {
    cwd: repoRoot(),
  });
}
