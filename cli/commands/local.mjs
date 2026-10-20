import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { c } from "../lib/color.mjs";
import { appsFromArgv, askYesNo, pickApps } from "../lib/prompt.mjs";
import { readLastServices, writeLastServices } from "../lib/profile.mjs";
import { checkEnvKeys, checkLocalServer, maybeTypecheck, warnLowDisk } from "../lib/checks.mjs";
import {
  ensureLocalEnvFiles,
  repoRoot,
  requireDocker,
  run,
  writeLocalEnvFiles,
} from "../lib/guard.mjs";

async function dockerCfg(picked) {
  const { loadDockerEnvironment } = await import("../../scripts/docker-env.mjs");
  return loadDockerEnvironment("local", { apps: picked });
}

async function composeEnv(cfg) {
  const { composeProcessEnv, composeArgs } = await import(
    "../../scripts/docker-env.mjs"
  );
  const extra = {
    BUILDKIT_MAX_PARALLELISM: cfg.dockerVars.BUILDKIT_MAX_PARALLELISM,
  };
  return { args: composeArgs(cfg), env: composeProcessEnv(cfg, extra) };
}

async function resolvePicked(argv, title) {
  const { listEnvApps } = await import("../../scripts/docker-env.mjs");
  const options = listEnvApps("local");
  const fromArgv = appsFromArgv(argv, options);
  if (fromArgv.length) {
    writeLastServices(repoRoot(), fromArgv);
    return fromArgv;
  }
  const hint = readLastServices(repoRoot()).filter((s) => options.includes(s));
  const picked = await pickApps(title, options, hint);
  writeLastServices(repoRoot(), picked);
  return picked;
}

function buildable(services, jsonApps) {
  return services.filter((s) => jsonApps.includes(s));
}

async function dockerCompose(cfg, composeSubArgs) {
  const { args, env } = await composeEnv(cfg);
  await run("docker", [...args, ...composeSubArgs], {
    extraEnv: {
      ...env,
      BUILDKIT_MAX_PARALLELISM: cfg.dockerVars.BUILDKIT_MAX_PARALLELISM,
    },
  });
}

function pnpmFilter(app) {
  return app === "website" || app === "mcp"
    ? `@payback-billing/${app}`
    : `@payback-billing/${app}...`;
}

async function installForServices(apps) {
  const filters = [];
  for (const app of apps) {
    const pkg = resolve(repoRoot(), app, "package.json");
    if (!existsSync(pkg)) {
      console.log(`${c.dim}skip ${app} — no package.json yet${c.reset}`);
      continue;
    }
    filters.push(pnpmFilter(app));
  }
  const unique = [...new Set(filters)];
  if (!unique.length) {
    console.log(`${c.dim}Nothing to install${c.reset}`);
    return;
  }
  console.log(
    `\n${c.green}▸ Installing on host…${c.reset} ${c.dim}${unique.join(" ")}${c.reset}`,
  );
  const args = ["install"];
  for (const f of unique) args.push("--filter", f);
  await run("pnpm", args);
  console.log(`${c.green}✓ packages installed on host${c.reset}`);
  console.log(
    `${c.dim}env local bind-mounts host node_modules — no install in Docker${c.reset}`,
  );
}

export async function installCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to install deps for?");
  await installForServices(picked);
}

export async function setupCmd(argv) {
  const picked = await resolvePicked(argv, "Which apps to bootstrap?");
  console.log(`
${c.yellow}${c.bold}Before Docker build${c.reset}
  Apps: ${picked.join(", ")}
`);

  const syncEnv = await askYesNo(
    argv,
    "--sync-env",
    "Recreate env from examples?",
    "fresh local values — default No, missing files still created",
  );
  writeLocalEnvFiles({ overwrite: syncEnv });
  console.log(
    syncEnv
      ? `${c.dim}env/*.env overwritten from *.example${c.reset}`
      : `${c.dim}existing env kept; missing files created from examples${c.reset}`,
  );

  const pruneImages = await askYesNo(
    argv,
    "--prune-images",
    "Prune old images first?",
    "default No — keep Docker cache",
  );
  console.log(
    pruneImages
      ? `${c.dim}will remove old containers + images for: ${picked.join(", ")}${c.reset}`
      : `${c.dim}Docker images kept${c.reset}`,
  );

  const removeVolumes = await askYesNo(
    argv,
    "--volumes",
    "Remove volumes too?",
    "DB data — default No",
  );
  console.log(
    removeVolumes
      ? `${c.yellow}⚠ volumes will be deleted${c.reset}`
      : `${c.dim}volumes kept${c.reset}`,
  );

  const startContainers = await askYesNo(
    argv,
    "--start",
    "Start containers after bootstrap?",
    "default No — build images only",
  );
  console.log(
    startContainers
      ? `${c.dim}will start containers after build${c.reset}`
      : `${c.dim}build only — start later with pnpm start${c.reset}`,
  );

  let runMigrations = false;
  if (startContainers && picked.includes("server")) {
    runMigrations = await askYesNo(
      argv,
      "--migrate",
      "Run database migrations?",
      "server only — default No",
    );
    console.log(
      runMigrations
        ? `${c.dim}will run TypeORM migrations after server start${c.reset}`
        : `${c.dim}skip migrations — run later with pnpm migrate${c.reset}`,
    );
  }

  await checkEnvKeys("local", argv);
  await maybeTypecheck(argv, picked);
  console.log(
    `${c.cyan}bootstrap${c.reset}  host install + images  apps=${picked.join(",")}`,
  );
  await installForServices(picked);
  await requireDocker();
  const cfg = await dockerCfg(picked);

  if (pruneImages || removeVolumes) {
    const downArgs = ["down", "--remove-orphans"];
    if (removeVolumes) downArgs.splice(1, 0, "-v");
    if (pruneImages) downArgs.push("--rmi", "local");
    console.log(`\n${c.yellow}▸ Cleaning Docker…${c.reset}`);
    await dockerCompose(cfg, downArgs);
  }

  await warnLowDisk(argv);
  const images = buildable(cfg.services, cfg.jsonApps);
  for (const svc of images) {
    console.log(`${c.cyan}build${c.reset}  ${svc}`);
    await dockerCompose(cfg, ["build", svc]);
  }

  if (startContainers) {
    const { collectHostPorts, assertHostPortsAvailable } = await import(
      "../../scripts/port-check.mjs"
    );
    assertHostPortsAvailable(
      cfg.projectName,
      collectHostPorts(cfg, cfg.services, cfg.root),
    );
    await dockerCompose(cfg, ["up", "-d", "--no-build", ...cfg.services]);
    const port = cfg.dockerVars.GATEWAY_EXPOSE;
    console.log(`\n${c.green}http://localhost:${port}/${c.reset}`);
    console.log(`${c.dim}  /app/  /server/  /mcp/  /mailpit/${c.reset}\n`);
  }

  if (runMigrations) {
    const { migrateCmd } = await import("./migrate.mjs");
    await migrateCmd(["run"]);
  }
  if (startContainers && picked.includes("server")) {
    await checkLocalServer(cfg, { migrated: runMigrations });
  }

  console.log(`${c.green}✓ bootstrap complete${c.reset}`);
}

export async function startCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to start?");
  await checkEnvKeys("local", argv);
  await requireDocker();
  const cfg = await dockerCfg(picked);
  const { collectHostPorts, assertHostPortsAvailable } = await import(
    "../../scripts/port-check.mjs"
  );
  assertHostPortsAvailable(
    cfg.projectName,
    collectHostPorts(cfg, cfg.services, cfg.root),
  );
  console.log(
    `${c.cyan}start${c.reset}  apps=${picked.join(",")}  compose=${cfg.services.join(",")}`,
  );
  await dockerCompose(cfg, ["up", "-d", "--no-build", ...cfg.services]);
  const port = cfg.dockerVars.GATEWAY_EXPOSE;
  console.log(`\n${c.green}http://localhost:${port}/${c.reset}`);
  console.log(`${c.dim}  /app/  /server/  /mcp/  /mailpit/${c.reset}\n`);
  if (picked.includes("server")) await checkLocalServer(cfg);
}

export async function restartCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to reload?");
  await requireDocker();
  const cfg = await dockerCfg(picked);
  // `--force-recreate`: without it compose leaves a container whose config
  // didn't change running as-is, so an edited env file was never re-read.
  await dockerCompose(cfg, [
    "up",
    "-d",
    "--no-deps",
    "--no-build",
    "--force-recreate",
    ...cfg.services,
  ]);
}

export async function stopCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to stop?");
  await requireDocker();
  const cfg = await dockerCfg(picked);
  await dockerCompose(cfg, ["stop", ...cfg.services]);
}

export async function logsCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to log?");
  await requireDocker();
  const cfg = await dockerCfg(picked);
  await dockerCompose(cfg, ["logs", "-f", "--tail", "200", ...cfg.services]);
}

export async function buildCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to build?");
  await requireDocker();
  await warnLowDisk(argv);
  const cfg = await dockerCfg(picked);
  const images = buildable(cfg.services, cfg.jsonApps);
  for (const svc of images) {
    console.log(`${c.cyan}build${c.reset}  ${svc}`);
    await dockerCompose(cfg, ["build", svc]);
  }
}

export async function cleanCmd(argv) {
  ensureLocalEnvFiles();
  const picked = await resolvePicked(argv, "Which apps to clean (containers)?");
  await requireDocker();
  const cfg = await dockerCfg(picked);
  await dockerCompose(cfg, ["rm", "-f", "-s", ...cfg.services]);
}

export async function clearCacheCmd(argv) {
  const picked = await resolvePicked(argv, "Which apps to clear cache for?");
  const root = repoRoot();
  const { listCacheDirs } = await import("../../scripts/docker-env.mjs");
  const dirs = listCacheDirs();
  for (const app of picked) {
    for (const rel of dirs[app] || []) {
      const p = resolve(root, rel);
      if (existsSync(p)) {
        rmSync(p, { recursive: true, force: true });
        console.log(`${c.dim}removed ${rel}${c.reset}`);
      }
    }
  }
}
