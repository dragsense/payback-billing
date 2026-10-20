import { execSync } from "node:child_process";
import { c } from "../lib/color.mjs";
import { run } from "../lib/guard.mjs";
import { ask, askYesNo, pickPreset } from "../lib/prompt.mjs";

const MIGRATE_MODES = [
  { key: "1", label: "Run pending", cmd: "run" },
  { key: "2", label: "Generate", cmd: "generate", detail: "Diff entities → server/src/migrations/<name>.ts" },
  { key: "3", label: "Revert last", cmd: "revert" },
];

/**
 * Run TypeORM migrations inside the running server container.
 * The command and workdir come from `environments.<env>.server.migrate`
 * (local: ts-node from source; staging/production: the built data-source).
 * DATABASE_URL points at the Docker hostname `postgres`, which only
 * resolves inside the compose network — so never on the host.
 * `pnpm migrate [run|generate|revert] [name]` — the mode is asked when missing.
 */
export async function migrateCmd(argv = [], envName = "local") {
  const { loadDockerEnvironment, migrationCommand } = await import("../../scripts/docker-env.mjs");
  const cfg = loadDockerEnvironment(envName, { apps: ["server"] });
  const mode =
    MIGRATE_MODES.find((m) => m.cmd === argv[0])?.cmd ??
    (await pickPreset("Migrate", MIGRATE_MODES)).cmd;
  const name =
    mode === "generate"
      ? argv[1] || (await ask(`${c.cyan}Migration name [auto]:${c.reset} `)) || "auto"
      : undefined;
  const cmd = migrationCommand(cfg, mode, name);
  if (mode === "revert" && !(await askYesNo(argv, "--yes", "Revert the last migration on the local database?", "default No"))) {
    throw new Error("Cancelled");
  }

  const container = `${cfg.projectName}-server`;
  const running = execSync(
    `docker ps --filter name=^/${container}$ --format "{{.Names}}"`,
  )
    .toString()
    .trim();
  if (running !== container) {
    throw new Error(`${container} is not running — start the server first`);
  }

  console.log(
    `${c.cyan}migrate${c.reset}  ${cmd.join(" ")} ${c.dim}(${container}, env=${cfg.name})${c.reset}`,
  );
  await run("docker", ["exec", "-w", cfg.migrate.workdir, container, ...cmd]);
}
