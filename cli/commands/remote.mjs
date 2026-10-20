import { execSync } from "node:child_process";
import { c } from "../lib/color.mjs";
import { repoRoot, run } from "../lib/guard.mjs";
import { checkEnvKeys, maybeTypecheck } from "../lib/checks.mjs";
import { askYesNo, pickApps, pickPreset } from "../lib/prompt.mjs";

/** CLI-only flags — answered here, not passed to scripts/remote.mjs. */
const CLI_FLAGS = ["--pushed", "--sync-env", "--typecheck", "--ignore-env-keys"];

/** Env upload/download picker entry for the environment's docker.env. */
const DOCKER_ENV = "docker.env";

const ACTIONS = [
  { label: "Deploy", cmd: "deploy", apps: true, detail: "Prepare host, optionally upload env, build + start picked apps." },
  { label: "Status", cmd: "status", detail: "Containers + Docker disk on the host." },
  { label: "Start", cmd: "start", apps: true },
  { label: "Reload", cmd: "reload", apps: true, detail: "Recreate picked apps — re-reads env files." },
  { label: "Stop", cmd: "stop", apps: true, detail: "Containers kept." },
  { label: "Logs", cmd: "logs", apps: true, detail: "Ctrl+C detaches." },
  { label: "Migrate", cmd: "migrate", detail: "Run / revert / show TypeORM migrations in the running server." },
  { label: "Upload env", cmd: "env", apps: true, detail: "Picked apps' env (and/or docker.env) → host, then reload." },
  { label: "Download env", cmd: "pull-env", apps: true, detail: "Picked apps' env (and/or docker.env) → env/<env>/." },
  { label: "Pull", cmd: "pull", detail: "git sync only (env/ kept)." },
  { label: "Backup", cmd: "backup", detail: "Pick database / uploads / redis / logs → backups/<host>-<timestamp>/ here." },
  { label: "Clean", cmd: "clean", apps: true, detail: "Remove picked containers (--images / --volumes to go further)." },
].map((a, i) => ({ ...a, key: String(i + 1) }));

// Generate needs the TypeScript source — local only (`pnpm migrate generate`).
const REMOTE_MIGRATE_MODES = [
  { key: "1", label: "Run pending", cmd: "run" },
  { key: "2", label: "Revert last", cmd: "revert" },
  { key: "3", label: "Show (applied / pending)", cmd: "show" },
];

function git(args) {
  try {
    return execSync(`git ${args}`, { cwd: repoRoot(), stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

/** The host resets to origin/<branch> — warn about what GitHub doesn't have, then ask. */
async function confirmBranchPushed({ name: host, branch, confirm }, argv) {
  console.log(`\n${c.bold}${host}${c.reset} will ${c.bold}git reset --hard origin/${branch}${c.reset} — code comes from GitHub, not this laptop.`);
  git(`fetch origin ${branch} --quiet`);
  const current = git("rev-parse --abbrev-ref HEAD");
  const dirty = git("status --porcelain")?.split("\n").filter(Boolean).length ?? 0;
  const unpushed = git(`rev-list --count origin/${branch}..${branch}`);
  const behind = git(`rev-list --count ${branch}..origin/${branch}`);
  if (current !== branch) {
    // Production: deploy only from a checkout of its own branch.
    if (confirm) throw new Error(`${host} deploys ${branch} — check out ${branch} first (on ${current})`);
    console.log(`${c.yellow}! checked out on ${current}, not ${branch}${c.reset}`);
  }
  if (dirty) console.log(`${c.yellow}! ${dirty} uncommitted change(s) — not deployed${c.reset}`);
  if (Number(unpushed)) console.log(`${c.yellow}! ${unpushed} local commit(s) on ${branch} not pushed${c.reset}`);
  if (Number(behind)) console.log(`${c.dim}origin/${branch} is ${behind} commit(s) ahead of local${c.reset}`);
  if (unpushed === null) console.log(`${c.dim}could not compare with origin/${branch}${c.reset}`);
  const head = git(`log -1 --format="%h %s (%cr)" origin/${branch}`);
  if (head) console.log(`${c.dim}origin/${branch}: ${head}${c.reset}`);

  if (!(await askYesNo(argv, "--pushed", `Branch ${branch} is up to date and pushed?`, "default No"))) {
    throw new Error(`Cancelled — push ${branch}, then run this again`);
  }
}

/**
 * pnpm remote [host] [action] [apps…] [flags] — anything missing is asked.
 * The work happens in scripts/remote.mjs (laptop side + SSH re-exec).
 */
export async function remoteCmd(argv = []) {
  const { listHosts, BACKUP_PARTS } = await import("../../scripts/remote.mjs");
  const { listEnvApps } = await import("../../scripts/docker-env.mjs");
  const hosts = listHosts();
  if (!hosts.length) throw new Error("deploy/hosts.json has no hosts");

  const modeAt = argv.indexOf("--mode");
  let migrateMode = modeAt >= 0 ? argv[modeAt + 1] : null;
  const rest = modeAt >= 0 ? argv.filter((_, i) => i !== modeAt && i !== modeAt + 1) : argv;
  const words = rest.filter((a) => !a.startsWith("-"));
  const flags = rest.filter((a) => a.startsWith("-") && !CLI_FLAGS.includes(a));

  let target = hosts.find((h) => h.name === words[0]);
  if (target) words.shift();
  else {
    const picked = await pickPreset(
      "Which host?",
      hosts.map((h, i) => ({
        key: String(i + 1),
        label: `${h.name}${h.isDefault ? " (default)" : ""}`,
        detail: `environments.${h.env}  git:${h.branch}`,
        cmd: h.name,
      })),
    );
    target = hosts.find((h) => h.name === picked.cmd);
  }
  const { name: host, env: envName } = target;

  let action = ACTIONS.find((a) => a.cmd === words[0]);
  if (action) words.shift();
  else action = await pickPreset(`Remote action on ${host}`, ACTIONS);

  if (action.cmd === "deploy" || action.cmd === "pull") {
    await confirmBranchPushed(target, argv);
  }

  let apps = words;
  const envFiles = action.cmd === "env" || action.cmd === "pull-env";
  if (action.apps && !apps.length && !flags.includes("--all") && !flags.includes("--docker-env")) {
    const options = listEnvApps(envName);
    // docker.env is its own pick here — only moved when asked for.
    apps = await pickApps(`Which apps on ${host} (${envName})?`, envFiles ? [...options, DOCKER_ENV] : options);
  }
  if (apps.includes(DOCKER_ENV)) {
    apps = apps.filter((a) => a !== DOCKER_ENV);
    flags.push("--docker-env");
  }
  if (action.cmd === "backup" && !apps.length && !flags.includes("--all")) {
    apps = await pickApps(`What to back up from ${host}?`, BACKUP_PARTS);
  }
  if (
    action.cmd === "deploy" &&
    !flags.includes("--no-sync-env") &&
    !(await askYesNo(argv, "--sync-env", "Sync docker.env + the picked apps' env first?", `default No — keep the env files on ${host}`))
  ) {
    flags.push("--no-sync-env");
  }
  if (action.cmd === "deploy" && !flags.includes("--no-sync-env")) await checkEnvKeys(envName, argv);
  if (action.cmd === "env") await checkEnvKeys(envName, argv);
  if (
    action.cmd === "deploy" &&
    !flags.includes("--check-disk") &&
    (await askYesNo([], "--check-disk", `Check free disk space on ${host} first?`, "default No — stops the deploy if low"))
  ) {
    flags.push("--check-disk");
  }
  if (action.cmd === "deploy") await maybeTypecheck(argv, apps.length ? apps : listEnvApps(envName));
  if (
    action.cmd === "deploy" &&
    (apps.includes("server") || flags.includes("--all")) &&
    !flags.includes("--migrate") &&
    (await askYesNo([], "--migrate", "Run migrations after the server starts?", "default No"))
  ) {
    flags.push("--migrate");
  }
  if (action.cmd === "migrate") {
    migrateMode ??= (await pickPreset(`Migrate on ${host}`, REMOTE_MIGRATE_MODES)).cmd;
    flags.push("--mode", migrateMode);
  }

  console.log(`${c.cyan}remote${c.reset}  ${host} ${action.cmd} ${apps.join(" ")} ${flags.join(" ")}`);
  await run("node", ["scripts/remote.mjs", "--host", host, "--action", action.cmd, ...apps, ...flags]);
}
