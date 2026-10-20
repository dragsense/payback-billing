#!/usr/bin/env node
/**
 * Remote stacks (staging / production) — one script, two sides.
 *
 * Laptop (over SSH; host from deploy/hosts.json):
 *   node scripts/remote.mjs --host staging --action deploy server client --migrate
 *   node scripts/remote.mjs --host production --action env
 *   node scripts/remote.mjs --host staging --action logs server
 *
 * Host (re-exec'd over SSH — compose runs where the containers are):
 *   node scripts/remote.mjs --env staging --action release server
 *
 * Nothing is hardcoded: hosts from deploy/hosts.json (values may be ${VAR}
 * from the shell), apps / requires / static / migrate from
 * docker/environments.json, names + ports from that env's docker.env.
 */
import { spawnSync } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import {
  composeArgs,
  composeProcessEnv,
  listDockerEnvironments,
  listEnvApps,
  listEnvFiles,
  loadDockerEnvironment,
  migrationCommand,
} from "./docker-env.mjs";
import { assertHostPortsAvailable, collectHostPorts } from "./port-check.mjs";
import {
  HEALTH_PROBE,
  MIN_FREE_GB,
  freeGb,
  pendingMigrations,
} from "./checks.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hostsPath = resolve(root, "deploy/hosts.json");

/** Run on the host (re-exec over SSH). */
const HOST_ACTIONS = ["status", "start", "reload", "stop", "logs", "clean", "migrate", "release"];
/** Run on the laptop (git / scp / orchestration). */
const LAPTOP_ACTIONS = ["deploy", "pull", "env", "pull-env", "backup"];
/** What `backup` can take — pick any, or --all. */
export const BACKUP_PARTS = ["database", "uploads", "redis", "logs"];
/** Change or remove what is running — asked first on hosts with "confirm". */
const RISKY = new Set(["deploy", "env", "stop", "clean", "migrate"]);
/** hosts.json keys a host inherits from the top level. */
const INHERITED = ["user", "host", "path", "branch", "gitUrl", "sshKey", "githubSshKey", "forwardAgent"];

function die(msg) {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

function help() {
  console.log(`
Usage:
  node scripts/remote.mjs --host <name> --action <action> [apps…|--all] [flags]
  node scripts/remote.mjs --env <${listDockerEnvironments().join("|")}> --action <action> [apps…|--all]

Laptop actions (--host):
  deploy     prepare host (folder, git, Docker) → upload env → build + start
  pull       git sync only (reset --hard origin/<branch>; env/ kept)
  env        upload env files → reload (--no-reload to skip)
  pull-env   download the host's env files into env/<env>/
  backup     <database|uploads|redis|logs…|--all> → backups/<host>-<timestamp>/ (read-only on the host)

Host actions (--host runs them over SSH, --env runs them here):
  status | start | reload | stop | logs | clean | migrate
  release    build images, extract static apps for the gateway, start

Flags:
  --all          every app in the environment
  --migrate      deploy/release: run migrations after the server starts
  --mode <m>     migrate: run (default) | revert | show
  --check-disk   deploy/release: stop if the host has under ${MIN_FREE_GB} GB free
  --no-sync-env  deploy: skip the env upload
  --docker-env   env/pull-env: include docker.env (alone when no apps named).
                 Env files move only for the picked apps; deploy always adds
                 docker.env; --all moves everything
  --no-reload    env: upload only
  --volumes      clean: also remove volumes (with --all: compose down -v)
  --images       clean: also remove the app images
  --yes          skip the confirm prompt on hosts with "confirm": true
`);
}

// ── args ──────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const out = {
    host: null,
    env: null,
    action: null,
    apps: [],
    all: false,
    migrate: false,
    migrateMode: "run",
    checkDisk: false,
    syncEnv: true,
    dockerEnv: false,
    reload: true,
    volumes: false,
    images: false,
    yes: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--host") out.host = argv[++i];
    else if (a === "--env") out.env = argv[++i];
    else if (a === "--action") out.action = argv[++i];
    else if (a === "--all" || a === "all") out.all = true;
    else if (a === "--migrate") out.migrate = true;
    else if (a === "--mode") out.migrateMode = argv[++i];
    else if (a === "--check-disk") out.checkDisk = true;
    else if (a === "--no-sync-env") out.syncEnv = false;
    else if (a === "--docker-env") out.dockerEnv = true;
    else if (a === "--no-reload") out.reload = false;
    else if (a === "--volumes") out.volumes = true;
    else if (a === "--images") out.images = true;
    else if (a === "--yes" || a === "-y") out.yes = true;
    else if (a === "--help" || a === "-h") out.help = true;
    else if (a.startsWith("-")) die(`Unknown flag: ${a}`);
    else if (!out.action && [...HOST_ACTIONS, ...LAPTOP_ACTIONS].includes(a)) out.action = a;
    else out.apps.push(a);
  }
  return out;
}

/** Apps named on the command line, checked against the environment's apps. */
function pickApps(envName, args, { required = true } = {}) {
  const known = listEnvApps(envName);
  if (args.all) return known;
  const unknown = args.apps.filter((a) => !known.includes(a));
  if (unknown.length) {
    die(`Not an app in ${envName}: ${unknown.join(", ")} (have: ${known.join(", ")})`);
  }
  if (required && !args.apps.length) die(`Pick apps (${known.join("|")}) or --all`);
  return [...new Set(args.apps)];
}

// ── shell helpers ─────────────────────────────────────────────────────

function q(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

function expandHome(p) {
  return p?.startsWith("~/") ? resolve(homedir(), p.slice(2)) : p;
}

function run(cmd, args, { env } = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  if (r.signal === "SIGINT") process.exit(0);
  if ((r.status ?? 1) !== 0) die(`${cmd} ${args[0] ?? ""} exited ${r.status ?? 1}`);
}

function capture(cmd, args, { env } = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return { status: r.status ?? 1, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() };
}

function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((done) =>
    rl.question(question, (a) => {
      rl.close();
      done(String(a || "").trim());
    }),
  );
}

// ── hosts.json ────────────────────────────────────────────────────────

/** `${VAR}` in hosts.json reads the shell environment; unset is an error. */
function expandVars(value, where) {
  if (typeof value !== "string") return value;
  return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_, name) => {
    const v = process.env[name];
    if (!v) die(`${where} uses \${${name}} but ${name} is not set in your environment`);
    return v;
  });
}

function readHosts() {
  if (!existsSync(hostsPath)) die(`Missing ${hostsPath}`);
  return JSON.parse(readFileSync(hostsPath, "utf8"));
}

export function listHosts() {
  const raw = readHosts();
  return Object.entries(raw.hosts || {}).map(([name, h]) => ({
    name,
    env: h.env,
    confirm: Boolean(h.confirm),
    branch: h.branch ?? raw.branch ?? "main",
    isDefault: name === raw.defaultHost,
  }));
}

function resolveHost(name) {
  const raw = readHosts();
  const own = raw.hosts?.[name];
  if (!own) die(`Unknown host: ${name} (known: ${Object.keys(raw.hosts || {}).join(", ")})`);
  const merged = {};
  for (const k of INHERITED) if (raw[k] != null && raw[k] !== "") merged[k] = raw[k];
  Object.assign(merged, own);
  const h = {};
  for (const [k, v] of Object.entries(merged)) h[k] = expandVars(v, `hosts.${name}.${k}`);
  if (!h.env) die(`hosts.${name}.env is required (an environment in docker/environments.json)`);
  if (!listDockerEnvironments().includes(h.env)) {
    die(`hosts.${name}.env "${h.env}" is not in docker/environments.json`);
  }
  for (const k of ["user", "host", "path", "branch"]) {
    if (!h[k]) die(`hosts.${name} needs "${k}" (own or top-level)`);
  }
  return { ...h, name, forwardAgent: h.forwardAgent !== false };
}

// ── ssh ───────────────────────────────────────────────────────────────

function sshOpts(h, { agent = false } = {}) {
  const opts = [
    "-o", "StrictHostKeyChecking=accept-new",
    "-o", "PreferredAuthentications=publickey",
    "-o", "PasswordAuthentication=no",
    "-o", "ConnectTimeout=30",
    // Long builds go quiet for minutes — keep the session alive.
    "-o", "ServerAliveInterval=30",
    "-o", "ServerAliveCountMax=20",
  ];
  if (agent && h.forwardAgent) opts.push("-A");
  if (h.sshKey) opts.push("-i", expandHome(h.sshKey), "-o", "IdentitiesOnly=yes");
  return opts;
}

function ssh(h, cmd, { agent = false, tty = false } = {}) {
  run("ssh", [...sshOpts(h, { agent }), ...(tty ? ["-t"] : []), `${h.user}@${h.host}`, cmd]);
}

function sshCapture(h, cmd) {
  return capture("ssh", [...sshOpts(h), `${h.user}@${h.host}`, cmd]);
}

/** `git` on the host uses your GitHub key through the forwarded agent. */
function loadGithubKey(h) {
  if (!h.forwardAgent || !h.githubSshKey) return;
  if (!process.env.SSH_AUTH_SOCK) {
    const r = capture("ssh-agent", ["-s"]);
    for (const line of r.out.split("\n")) {
      const m = line.match(/^(SSH_AUTH_SOCK|SSH_AGENT_PID)=([^;]+)/);
      if (m) process.env[m[1]] = m[2];
    }
  }
  const key = expandHome(h.githubSshKey);
  if (!existsSync(key)) die(`githubSshKey not found: ${h.githubSshKey}`);
  const pub = existsSync(`${key}.pub`) ? readFileSync(`${key}.pub`, "utf8").split(" ")[1] : "";
  if (pub && capture("ssh-add", ["-L"]).out.includes(pub)) return;
  run("ssh-add", [key]);
}

/** mkdir as the SSH user; falls back to passwordless sudo + chown. */
function ensureRemoteDir(h, dir) {
  ssh(
    h,
    `set -e
d=${q(dir)}
if [ ! -d "$d" ]; then mkdir -p "$d" 2>/dev/null || { sudo -n mkdir -p "$d" && sudo -n chown ${q(`${h.user}:${h.user}`)} "$d"; }; fi
if [ ! -w "$d" ]; then sudo -n chown -R ${q(`${h.user}:${h.user}`)} "$d"; fi`,
  );
}

function assertProjectOnHost(h) {
  const r = sshCapture(
    h,
    `if [ -f ${q(`${h.path}/scripts/remote.mjs`)} ]; then echo OK; else echo MISSING; fi`,
  );
  if (r.status !== 0) die(`Cannot reach ${h.user}@${h.host}: ${r.err || "ssh failed"}`);
  if (!r.out.includes("OK")) die(`No project at ${h.host}:${h.path} — run deploy first`);
}

/** Every host asks y/N; "confirm" hosts (production) need their name typed and must track main. */
async function confirmRisky(h, args) {
  if (h.confirm && h.branch !== "main") die(`hosts.${h.name} has "confirm" — its branch must be main, not ${h.branch}`);
  if (!RISKY.has(args.action) || args.yes) return;
  const where = `${args.action} on ${h.name} (${h.host}, branch ${h.branch})`;
  if (h.confirm) {
    const typed = await ask(`⚠ ${where}. Type "${h.name}" to continue: `);
    if (typed !== h.name) die("Cancelled");
    return;
  }
  const ans = (await ask(`⚠ ${where}. Continue? [y/N]: `)).toLowerCase();
  if (ans !== "y" && ans !== "yes") die("Cancelled");
}

// ── env files (laptop) ────────────────────────────────────────────────

/**
 * Env files the host's environment reads. A missing one is created from
 * its example and the run stops — never ship example values unread.
 */
function localEnvFiles(envName, filter) {
  const files = listEnvFiles(envName, filter);
  const created = [];
  for (const { file, example } of files) {
    const abs = resolve(root, file);
    if (existsSync(abs)) continue;
    if (!example || !existsSync(resolve(root, example))) {
      die(`Missing ${file} and no example to create it from (add <file>.example)`);
    }
    mkdirSync(dirname(abs), { recursive: true });
    copyFileSync(resolve(root, example), abs);
    created.push(file);
  }
  if (created.length) {
    die(
      `Created from examples — edit them for ${envName}, then run again:\n  ${created.join("\n  ")}`,
    );
  }
  return files.map((f) => f.file);
}

/** The picked apps' env files; docker.env with --docker-env or --all (deploy: always). */
function envFilter(args, apps) {
  return { apps, docker: args.action === "deploy" || args.dockerEnv || args.all };
}

/** env / pull-env: no apps named → docker.env alone with --docker-env, else everything. */
function envApps(h, args) {
  const all = args.all || (!args.apps.length && !args.dockerEnv);
  const apps = pickApps(h.env, { ...args, all }, { required: false });
  return { apps, filter: envFilter({ ...args, all }, apps) };
}

function pushEnv(h, filter) {
  const files = localEnvFiles(h.env, filter);
  if (!files.length) die("No env files to upload — pick apps or --docker-env");
  console.log(`→ env → ${h.name}: ${files.join(", ")}`);
  for (const dir of new Set(files.map((f) => dirname(`${h.path}/${f}`)))) ensureRemoteDir(h, dir);
  for (const f of files) {
    run("scp", [...sshOpts(h), resolve(root, f), `${h.user}@${h.host}:${h.path}/${f}`]);
  }
  console.log(`✓ ${files.length} env file(s) uploaded`);
}

function pullEnv(h, filter) {
  let n = 0;
  for (const { file } of listEnvFiles(h.env, filter)) {
    const remote = `${h.path}/${file}`;
    if (!sshCapture(h, `[ -f ${q(remote)} ] && echo YES || echo NO`).out.includes("YES")) {
      console.log(`  ${file}: not on host — skip`);
      continue;
    }
    mkdirSync(dirname(resolve(root, file)), { recursive: true });
    run("scp", [...sshOpts(h), `${h.user}@${h.host}:${remote}`, resolve(root, file)]);
    console.log(`  ${file}: → laptop`);
    n++;
  }
  console.log(`✓ ${n} env file(s) downloaded`);
}

// ── backup (laptop) ───────────────────────────────────────────────────

/** Runs `cmd` on the host and writes its stdout to `file` on the laptop. */
function sshToFile(h, cmd, file) {
  const fd = openSync(file, "w");
  try {
    const r = spawnSync("ssh", [...sshOpts(h), `${h.user}@${h.host}`, cmd], {
      cwd: root,
      stdio: ["ignore", fd, "inherit"],
    });
    if (r.signal === "SIGINT") process.exit(0);
    if ((r.status ?? 1) !== 0) die(`backup of ${file} failed (exit ${r.status ?? 1})`);
  } finally {
    closeSync(fd);
  }
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/**
 * Database dump + the stack's other named volumes → backups/<host>-<timestamp>/.
 * Names come from the host env's docker.env. Only reads on the host: the dump
 * runs in whichever container mounts the postgres volume, and volumes are
 * tarred read-only with the postgres image already there. The postgres volume
 * itself is not tarred — the dump is the consistent copy.
 */
function backup(h, args) {
  const unknown = args.apps.filter((p) => !BACKUP_PARTS.includes(p));
  if (unknown.length) die(`Not a backup part: ${unknown.join(", ")} (have: ${BACKUP_PARTS.join(", ")})`);
  if (!args.all && !args.apps.length) die(`Pick what to back up (${BACKUP_PARTS.join("|")}) or --all`);
  const parts = new Set(args.all ? BACKUP_PARTS : args.apps);

  const v = loadDockerEnvironment(h.env, { apps: listEnvApps(h.env) }).dockerVars;
  const pgVolume = v.POSTGRES_VOLUME_NAME;
  const volumes = [
    parts.has("uploads") && (v.UPLOADS_VOLUME_NAME || `${v.COMPOSE_PROJECT_NAME}_server_uploads`),
    parts.has("redis") && v.REDIS_VOLUME_NAME,
    parts.has("logs") && v.LOGS_VOLUME_NAME,
  ].filter(Boolean);

  const probe = sshCapture(h, `docker ps -q --filter volume=${q(pgVolume)} | head -1`);
  if (probe.status !== 0) die(`Cannot reach ${h.user}@${h.host}: ${probe.err || "ssh failed"}`);
  const pg = probe.out;
  if (parts.has("database") && !pg) {
    die(`No running container mounts ${pgVolume} on ${h.name} — is postgres up?`);
  }
  const present = new Set(
    sshCapture(h, "docker volume ls -q").out.split(/\s+/).filter(Boolean),
  );

  const dir = resolve(root, "backups", `${h.name}-${stamp()}`);
  mkdirSync(dir, { recursive: true });
  console.log(`\n▸ Backup ${h.name} (${h.host}) → ${dir}`);

  if (parts.has("database")) {
    const pgUser = q(v.POSTGRES_USER);
    sshToFile(h, `docker exec ${q(pg)} pg_dump -U ${pgUser} -Fc ${q(v.POSTGRES_DB)}`, `${dir}/${v.POSTGRES_DB}.dump`);
    console.log(`✓ database ${v.POSTGRES_DB} → ${v.POSTGRES_DB}.dump`);
    sshToFile(h, `docker exec ${q(pg)} pg_dumpall -U ${pgUser} --globals-only`, `${dir}/globals.sql`);
    console.log("✓ roles → globals.sql");
  }

  for (const vol of volumes) {
    if (!present.has(vol)) {
      console.log(`· ${vol}: not on host — skip`);
      continue;
    }
    const file = `${dir}/${vol}.tar.gz`;
    sshToFile(
      h,
      `docker run --rm -v ${q(`${vol}:/v:ro`)} --entrypoint tar ${q(v.POSTGRES_IMAGE)} czf - -C /v .`,
      file,
    );
    console.log(`✓ ${vol} → ${vol}.tar.gz (${(statSync(file).size / 1024 / 1024).toFixed(1)} MB)`);
  }
  console.log(`\n✓ backup done: ${dir}`);
}

// ── host prep (laptop) ────────────────────────────────────────────────

function gitSync(h) {
  loadGithubKey(h);
  const b = q(h.branch);
  ssh(
    h,
    `cd ${q(h.path)} && git fetch --all --prune && git checkout ${b} && git reset --hard ${q(`origin/${h.branch}`)} && git clean -fd -e env`,
    { agent: true },
  );
  console.log(`✓ git synced to origin/${h.branch} (env/ kept)`);
}

/** Folder, git checkout and Docker/Node on the host — each step skips when done. */
function prepareHost(h) {
  console.log(`\n▸ Prepare ${h.name}  ${h.user}@${h.host}:${h.path}  (env=${h.env}, branch=${h.branch})`);
  const probe = sshCapture(h, `[ -d ${q(`${h.path}/.git`)} ] && echo GIT || echo NOGIT`);
  if (probe.status !== 0) die(`Cannot reach ${h.user}@${h.host}: ${probe.err || "ssh failed"}`);

  ensureRemoteDir(h, h.path);
  if (probe.out.includes("NOGIT")) {
    const gitUrl = h.gitUrl || capture("git", ["remote", "get-url", "origin"]).out;
    if (!gitUrl) die('No gitUrl in deploy/hosts.json and no local "origin" remote');
    const empty = sshCapture(h, `[ -z "$(ls -A ${q(h.path)})" ] && echo EMPTY || echo FULL`);
    if (!empty.out.includes("EMPTY")) die(`${h.path} is not empty and not a git checkout`);
    loadGithubKey(h);
    ssh(h, `git clone --branch ${q(h.branch)} ${q(gitUrl)} ${q(h.path)}`, { agent: true });
    console.log(`✓ cloned ${gitUrl}`);
  } else {
    gitSync(h);
  }

  const tools = sshCapture(
    h,
    "command -v node >/dev/null && docker compose version >/dev/null && docker info >/dev/null && echo OK",
  );
  if (!tools.out.includes("OK")) {
    die(`Host needs node, Docker and Compose v2 (docker info must work for ${h.user})`);
  }
  console.log("✓ node + docker ready");
}

/** Re-exec a host action in the checkout on the host. */
function onHost(h, action, args, apps) {
  const parts = ["node", "./scripts/remote.mjs", "--env", h.env, "--action", action, ...apps];
  if (args.all) parts.push("--all");
  if (args.migrate) parts.push("--migrate");
  if (args.migrateMode !== "run") parts.push("--mode", args.migrateMode);
  if (args.checkDisk) parts.push("--check-disk");
  if (args.volumes) parts.push("--volumes");
  if (args.images) parts.push("--images");
  console.log(`▸ ${action} on ${h.name}${apps.length ? `: ${apps.join(", ")}` : ""}`);
  ssh(h, `cd ${q(h.path)} && ${parts.map(q).join(" ")}`, { tty: action === "logs" });
}

async function runLaptop(args) {
  const h = resolveHost(args.host);
  await confirmRisky(h, args);

  switch (args.action) {
    case "deploy": {
      const apps = pickApps(h.env, args);
      if (args.syncEnv) localEnvFiles(h.env, envFilter(args, apps));
      prepareHost(h);
      if (args.syncEnv) pushEnv(h, envFilter(args, apps));
      onHost(h, "release", { ...args, all: false }, apps);
      console.log(`\n✓ deployed ${apps.join(", ")} → ${h.name}`);
      return;
    }
    case "pull":
      assertProjectOnHost(h);
      gitSync(h);
      return;
    case "env": {
      assertProjectOnHost(h);
      const { apps, filter } = envApps(h, args);
      pushEnv(h, filter);
      if (!args.reload || !apps.length) return;
      // Built-in VITE_* values only change on deploy — reload what has a container.
      onHost(h, "reload", { ...args, all: false }, apps);
      return;
    }
    case "pull-env":
      assertProjectOnHost(h);
      pullEnv(h, envApps(h, args).filter);
      return;
    case "backup":
      backup(h, args);
      return;
    default: {
      assertProjectOnHost(h);
      const apps = pickApps(h.env, args, { required: !["status", "migrate"].includes(args.action) && !args.all });
      onHost(h, args.action, { ...args, all: false }, apps);
    }
  }
}

// ── host side ─────────────────────────────────────────────────────────

function compose(cfg) {
  const args = composeArgs(cfg);
  const env = composeProcessEnv(cfg);
  return {
    dc: (...extra) => run("docker", [...args, ...extra], { env }),
    dcCapture: (...extra) => capture("docker", [...args, ...extra], { env }),
  };
}

/** Copy a static app's build out of its image into the folder the gateway mounts. */
function extractStatic(cfg, app) {
  const spec = cfg.static[app];
  if (!spec?.from || !spec?.to) die(`static.${app} needs from + to in docker/environments.json`);
  const image = `${cfg.projectName}-${app}${composeProcessEnv(cfg).IMAGE_SUFFIX}`;
  // Copy inside a container: the previous build's files are root-owned.
  run("docker", [
    "run", "--rm",
    "-v", `${resolve(root, spec.to)}:/out`,
    "--entrypoint", "sh",
    image,
    "-c", `find /out -mindepth 1 -delete && cp -a ${q(spec.from)} /out/`,
  ]);
  console.log(`✓ ${app} → ${spec.to}`);
}

function checkPorts(cfg, services) {
  assertHostPortsAvailable(cfg.projectName, collectHostPorts(cfg, services, root));
}

function migrate(cfg, mode = "run") {
  const cmd = migrationCommand(cfg, mode);
  console.log(`▸ migrate: ${cmd.join(" ")}`);
  const { dc } = compose(cfg);
  dc("exec", "-T", "-w", cfg.migrate.workdir, "server", ...cmd);
  console.log(`✓ migration:${mode} done`);
}

/** After a deploy without --migrate: say if the database is behind the code. */
function warnPending(cfg) {
  const { dcCapture } = compose(cfg);
  const r = dcCapture("exec", "-T", "-w", cfg.migrate.workdir, "server", ...migrationCommand(cfg, "show"));
  const pending = pendingMigrations(r.out);
  if (pending.length) {
    console.log(`⚠ ${pending.length} migration(s) pending: ${pending.join(", ")}
  run: pnpm remote <host> migrate`);
  }
}

function runHost(args) {
  const envName = args.env;
  const apps = pickApps(envName, args, {
    required: !["status", "migrate"].includes(args.action),
  });
  const cfg = loadDockerEnvironment(envName, {
    apps: apps.length ? apps : listEnvApps(envName),
  });
  const { dc, dcCapture } = compose(cfg);
  const services = cfg.services;
  // Apps + gateway; the rest of `services` is infra from requires[] (db, cache…).
  const own = services.filter((s) => cfg.jsonApps.includes(s) || s === "gateway");
  const infra = services.filter((s) => !own.includes(s));
  const statics = cfg.apps.filter((a) => cfg.staticApps.includes(a));
  console.log(`▸ env=${cfg.name}  project=${cfg.projectName}  action=${args.action}`);

  switch (args.action) {
    case "status":
      dc("ps", "-a");
      run("docker", ["system", "df"]);
      return;

    case "release": {
      checkPorts(cfg, services);
      const free = args.checkDisk ? freeGb("/") : null;
      if (free !== null) console.log(`▸ disk: ${free.toFixed(1)} GB free`);
      if (free !== null && free < MIN_FREE_GB) {
        die(`Only ${free.toFixed(1)} GB free (need ${MIN_FREE_GB}) — run clean --images or docker system prune first`);
      }
      for (const app of cfg.apps) {
        console.log(`\n📦 build ${app}`);
        dc("build", app);
      }
      for (const app of statics) extractStatic(cfg, app);
      // Infra is started if missing, never recreated (no db restart on deploy).
      if (infra.length) dc("up", "-d", "--wait", ...infra);
      dc("up", "-d", "--no-deps", "--force-recreate", ...own);
      if (args.migrate && cfg.apps.includes("server")) migrate(cfg);
      console.log(`✓ released ${cfg.apps.join(", ")}`);
      if (cfg.apps.includes("server")) {
        const healthy = dcCapture("exec", "-T", "server", ...HEALTH_PROBE).status === 0;
        console.log(healthy ? "✓ server healthy" : "⚠ server did not answer /api/health — check logs");
        if (healthy && !args.migrate) warnPending(cfg);
      }
      // Each build leaves the previous images untagged, and the build cache
      // only grows — clear both, keeping recent cache so builds stay fast.
      run("docker", ["image", "prune", "-f"]);
      run("docker", ["builder", "prune", "-f", "--filter", "until=72h"]);
      return;
    }

    case "start":
      checkPorts(cfg, services);
      dc("up", "-d", "--no-build", ...services);
      return;

    case "reload":
      checkPorts(cfg, services);
      // --force-recreate re-reads env files; --no-deps leaves infra alone.
      dc("up", "-d", "--no-build", "--no-deps", "--force-recreate", ...own);
      return;

    case "stop":
      dc("stop", ...services);
      return;

    case "logs": {
      const running = new Set(dcCapture("ps", "--status", "running", "--services").out.split(/\s+/));
      const live = services.filter((s) => running.has(s));
      if (!live.length) die(`None of ${services.join(", ")} are running`);
      dc("logs", "-f", "--tail", "200", ...live);
      return;
    }

    case "migrate":
      migrate(cfg, args.migrateMode);
      return;

    case "clean": {
      if (args.all) {
        const down = ["down", "--remove-orphans"];
        if (args.volumes) down.push("-v");
        if (args.images) down.push("--rmi", "local");
        dc(...down);
      } else {
        // Only the picked apps' containers — infra and shared volumes stay.
        const picked = services.filter((s) => cfg.apps.includes(s));
        if (picked.length) dc("rm", "-s", "-f", ...picked);
        if (args.images) {
          const suffix = composeProcessEnv(cfg).IMAGE_SUFFIX;
          for (const app of cfg.apps) {
            spawnSync("docker", ["rmi", "-f", `${cfg.projectName}-${app}${suffix}`], { stdio: "inherit" });
          }
        }
        if (args.volumes) console.log("· --volumes only applies with --all (volumes are shared)");
      }
      console.log("✓ clean done (env/ kept)");
      return;
    }

    default:
      die(`Unknown host action: ${args.action}`);
  }
}

// ── main ──────────────────────────────────────────────────────────────

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.action) {
    help();
    process.exit(args.help ? 0 : 1);
  }
  try {
    if (args.host) {
      await runLaptop(args);
    } else if (LAPTOP_ACTIONS.includes(args.action)) {
      die(`${args.action} runs from your laptop — pass --host <name>`);
    } else if (!args.env) {
      die("Pass --host <name> (from your laptop) or --env <name> (on the host)");
    } else if (args.env === "local") {
      die("--env local is the laptop stack — use pnpm start / stop / logs");
    } else {
      runHost(args);
    }
  } catch (err) {
    die(err instanceof Error ? err.message : String(err));
  }
}
