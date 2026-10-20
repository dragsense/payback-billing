/**
 * Pre/post-deploy checks shared by the CLI (local + laptop side of remote)
 * and scripts/remote.mjs on the host. Plain node, no prompts — callers decide
 * whether a failed check warns or stops.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

/** Below this, a build is refused on a host and warned about locally. */
export const MIN_FREE_GB = 5;

function envKeys(path) {
  return new Set(
    readFileSync(path, "utf8")
      .split("\n")
      .map((l) => l.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1])
      .filter(Boolean),
  );
}

/** Keys an example declares that its env file lacks. `files` = listEnvFiles(env). */
export function envKeyGaps(root, files) {
  const gaps = [];
  for (const { file, example } of files) {
    const abs = resolve(root, file);
    const ex = resolve(root, example);
    if (!existsSync(abs) || !existsSync(ex)) continue;
    const have = envKeys(abs);
    const missing = [...envKeys(ex)].filter((k) => !have.has(k));
    if (missing.length) gaps.push({ file, missing });
  }
  return gaps;
}

export function formatEnvGaps(gaps) {
  return gaps.map((g) => `  ${g.file}: ${g.missing.join(", ")}`).join("\n");
}

/** Free GB on the disk holding `path` (`df -Pk`), or null when df is unavailable. */
export function freeGb(path) {
  const r = spawnSync("df", ["-Pk", path], { encoding: "utf8" });
  if (r.status !== 0) return null;
  const kb = Number(r.stdout.trim().split("\n").at(-1)?.split(/\s+/)[3]);
  return Number.isFinite(kb) ? kb / 1024 / 1024 : null;
}

/**
 * Runs inside the server container: polls /api/health on its own PORT
 * for up to a minute. Exit 0 = healthy.
 */
export const HEALTH_PROBE = [
  "node",
  "-e",
  "const u=`http://127.0.0.1:${process.env.PORT}/api/health`;let i=0;" +
    "const t=()=>fetch(u).then(r=>{if(!r.ok)throw 0;console.log('healthy: '+u)})" +
    ".catch(()=>++i<30?setTimeout(t,2000):(console.error('no answer from '+u),process.exit(1)));t();",
];

/** Pending entries in `typeorm migration:show` output (`[ ] Name`). */
export function pendingMigrations(showOut) {
  return String(showOut || "")
    .split("\n")
    .filter((l) => /^\s*\[ \]/.test(l))
    .map((l) => l.replace(/^\s*\[ \]\s*/, "").trim());
}

const TSC = ["node_modules/typescript/bin/tsc", "--noEmit", "--incremental", "false"];

/**
 * Steps per package. Website has no typescript of its own (@astrojs/check
 * fails to load under pnpm here), so it borrows client's tsc (5.x — 6 rejects
 * the website's baseUrl) — .ts/.tsx only,
 * not .astro. No `astro sync`: it clears node_modules/.vite, which the dev
 * container owns as root; that container keeps the generated types current.
 */
const TYPECHECK_STEPS = {
  contracts: [["node", TSC]],
  server: [["node", TSC]],
  // No `react-router typegen`: .react-router/ is root-owned, written by the dev container.
  client: [["node", TSC]],
  mcp: [["node", TSC]],
  website: [["node", [`../client/${TSC[0]}`, ...TSC.slice(1)]]],
};

export const TYPECHECK_TARGETS = Object.keys(TYPECHECK_STEPS);

/** tsc --noEmit in each picked package. True when all pass. */
export function typecheck(root, targets = ["contracts", "server", "client"]) {
  const failed = [];
  for (const dir of targets) {
    for (const [cmd, args] of TYPECHECK_STEPS[dir]) {
      console.log(`▸ typecheck ${dir}: ${cmd} ${args.join(" ")}`);
      const r = spawnSync(cmd, args, { cwd: resolve(root, dir), stdio: "inherit" });
      if (r.status !== 0) {
        failed.push(dir);
        break;
      }
    }
  }
  if (failed.length) console.log(`✗ typecheck failed: ${failed.join(", ")}`);
  return !failed.length;
}
