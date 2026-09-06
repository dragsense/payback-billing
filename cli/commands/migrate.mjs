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

  // DATABASE_URL points at the Docker-network hostname `postgres`, which
  // only resolves inside the compose network — run this in the server
  // container itself, not on the host.
  const { loadDockerEnvironment } = await import("../../scripts/docker-env.mjs");
  const cfg = await loadDockerEnvironment("local", { apps: ["server"] });
  const container = `${cfg.projectName}-server`;

  const { execSync } = await import("node:child_process");
  const running = execSync(
    `docker ps --filter name=^/${container}$ --format "{{.Names}}"`,
  )
    .toString()
    .trim();
  if (running !== container) {
    throw new Error(`${container} is not running — start it first (pnpm start server)`);
  }

  console.log(`${c.cyan}migrate${c.reset}  TypeORM migration:run (in ${container})`);
  await run("docker", [
    "exec",
    "-w",
    "/app/server",
    container,
    "pnpm",
    "migration:run",
  ]);
}
