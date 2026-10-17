import { execSync } from "node:child_process";
import { c } from "../lib/color.mjs";
import { run } from "../lib/guard.mjs";

/**
 * Run TypeORM migrations inside the running server container.
 * The command and workdir come from `environments.<env>.server.migrate`
 * (local: ts-node from source; staging/production: the built data-source).
 * DATABASE_URL points at the Docker hostname `postgres`, which only
 * resolves inside the compose network — so never on the host.
 */
export async function migrateCmd(envName = "local") {
  const { loadDockerEnvironment } = await import("../../scripts/docker-env.mjs");
  const cfg = loadDockerEnvironment(envName, { apps: ["server"] });
  if (!cfg.migrate?.cmd?.length) {
    throw new Error(`environments.${cfg.name}.server.migrate is not set`);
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
    `${c.cyan}migrate${c.reset}  ${cfg.migrate.cmd.join(" ")} ${c.dim}(${container}, env=${cfg.name})${c.reset}`,
  );
  await run("docker", [
    "exec",
    "-w",
    cfg.migrate.workdir,
    container,
    ...cfg.migrate.cmd,
  ]);
}
