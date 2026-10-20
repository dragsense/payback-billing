import { spawnSync } from "node:child_process";
import { c } from "./color.mjs";
import { repoRoot } from "./guard.mjs";
import { appsFromArgv, askYesNo, pickApps } from "./prompt.mjs";

/** Interactive wrappers over scripts/checks.mjs, shared by local + remote commands. */

/** Missing keys vs the examples — asks to continue (default No). */
export async function checkEnvKeys(envName, argv = []) {
  const { listEnvFiles } = await import("../../scripts/docker-env.mjs");
  const { envKeyGaps, formatEnvGaps } = await import("../../scripts/checks.mjs");
  const gaps = envKeyGaps(repoRoot(), listEnvFiles(envName));
  if (!gaps.length) {
    console.log(`${c.dim}env keys match the examples${c.reset}`);
    return;
  }
  console.log(`${c.yellow}⚠ env keys missing (in the .example, not in the file):${c.reset}\n${formatEnvGaps(gaps)}`);
  if (!(await askYesNo(argv, "--ignore-env-keys", "Continue anyway?", "default No"))) {
    throw new Error("Cancelled — add the missing keys first");
  }
}

/** `pnpm typecheck [contracts|server|client|mcp|website|all]` — packages asked when missing. */
export async function typecheckCmd(argv = []) {
  const { typecheck, TYPECHECK_TARGETS } = await import("../../scripts/checks.mjs");
  const fromArgv = appsFromArgv(argv, TYPECHECK_TARGETS);
  const targets = fromArgv.length ? fromArgv : await pickApps("What to type-check?", TYPECHECK_TARGETS);
  if (!typecheck(repoRoot(), targets)) throw new Error("Typecheck failed — see the output above");
  console.log(`${c.green}✓ typecheck passed: ${targets.join(", ")}${c.reset}`);
}

/** Apps that import @payback-billing/contracts — checking them checks it too. */
const USES_CONTRACTS = ["client", "server"];

/** Optional type-check of the apps being built (+ contracts when they use it). */
export async function maybeTypecheck(argv = [], apps = []) {
  const { TYPECHECK_TARGETS } = await import("../../scripts/checks.mjs");
  const targets = TYPECHECK_TARGETS.filter(
    (t) => apps.includes(t) || (t === "contracts" && apps.some((a) => USES_CONTRACTS.includes(a))),
  );
  if (!targets.length) return;
  if (!(await askYesNo(argv, "--typecheck", `Type-check ${targets.join(", ")} first?`, "default No"))) return;
  await typecheckCmd(targets);
}

/** Asked (default No); warns when under MIN_FREE_GB. */
export async function warnLowDisk(argv = [], path = repoRoot()) {
  if (!(await askYesNo(argv, "--check-disk", "Check free disk space first?", "default No"))) return;
  const { freeGb, MIN_FREE_GB } = await import("../../scripts/checks.mjs");
  const free = freeGb(path);
  if (free !== null && free < MIN_FREE_GB) {
    console.log(`${c.yellow}⚠ only ${free.toFixed(1)} GB free — Docker builds may fail (pnpm clean / docker system prune)${c.reset}`);
  }
}

/** Local server container: /api/health, then pending migrations when not migrating. */
export async function checkLocalServer(cfg, { migrated = false } = {}) {
  const { HEALTH_PROBE, pendingMigrations } = await import("../../scripts/checks.mjs");
  const { migrationCommand } = await import("../../scripts/docker-env.mjs");
  const container = `${cfg.projectName}-server`;
  const exec = (cmd, workdir) =>
    spawnSync("docker", ["exec", ...(workdir ? ["-w", workdir] : []), container, ...cmd], {
      encoding: "utf8",
    });
  console.log(`${c.dim}waiting for server /api/health…${c.reset}`);
  if (exec(HEALTH_PROBE).status !== 0) {
    console.log(`${c.yellow}⚠ server did not answer /api/health — pnpm logs server${c.reset}`);
    return;
  }
  console.log(`${c.green}✓ server healthy${c.reset}`);
  if (migrated) return;
  const show = exec(migrationCommand(cfg, "show"), cfg.migrate.workdir);
  if (show.status !== 0) {
    console.log(`${c.dim}could not list migrations${c.reset}`);
    return;
  }
  const pending = pendingMigrations(show.stdout);
  if (pending.length) {
    console.log(`${c.yellow}⚠ ${pending.length} migration(s) pending: ${pending.join(", ")} — pnpm migrate run${c.reset}`);
  }
}
