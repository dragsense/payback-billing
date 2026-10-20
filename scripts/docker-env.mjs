/**
 * Load docker/environments.json. Apps / requires / serviceOrder come from JSON.
 * Infra names in requires[] must exist as compose services or this throws.
 * Environment name "local" is required. Bind repo node_modules only when name is local.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writePublishPortsCompose } from "./port-check.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = resolve(root, "docker/environments.json");

export function readEnvFile(filePath) {
  const out = {};
  if (!existsSync(filePath)) return out;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    out[t.slice(0, i).trim()] = v;
  }
  return out;
}

function readConfig() {
  if (!existsSync(configPath)) {
    throw new Error(`Missing ${configPath}`);
  }
  const raw = JSON.parse(readFileSync(configPath, "utf8"));
  if (!raw.environments?.local) {
    throw new Error(
      "environments.local is required in docker/environments.json",
    );
  }
  if (!Array.isArray(raw.apps) || !raw.apps.length) {
    throw new Error("docker/environments.json must list apps[]");
  }
  if (!Array.isArray(raw.serviceOrder) || !raw.serviceOrder.length) {
    throw new Error("docker/environments.json must list serviceOrder[]");
  }
  if (!Array.isArray(raw.dockerEnvRequired) || !raw.dockerEnvRequired.length) {
    throw new Error("docker/environments.json must list dockerEnvRequired[]");
  }
  return raw;
}

function appBlock(envBlock, name) {
  const b = envBlock?.[name];
  return b && typeof b === "object" ? b : null;
}

export function listComposeServices(composeRel) {
  const abs = resolve(root, composeRel);
  if (!existsSync(abs)) {
    throw new Error(`Missing compose file: ${composeRel}`);
  }
  const names = new Set();
  let inServices = false;
  for (const line of readFileSync(abs, "utf8").split(/\n/)) {
    if (/^services:\s*$/.test(line)) {
      inServices = true;
      continue;
    }
    if (inServices && /^[a-zA-Z]/.test(line)) {
      inServices = false;
    }
    if (!inServices) continue;
    const m = line.match(/^  ([a-zA-Z0-9_-]+):\s*$/);
    if (m) names.add(m[1]);
  }
  return names;
}

function assertInCompose(names, composeServices, composeRel) {
  for (const n of names) {
    if (!composeServices.has(n)) {
      throw new Error(
        `requires "${n}" but ${composeRel} has no service ${n}`,
      );
    }
  }
}

function requireDockerEnvKeys(dockerEnvRel, requiredKeys) {
  const abs = resolve(root, dockerEnvRel);
  if (!existsSync(abs)) {
    throw new Error(`Missing ${dockerEnvRel} (copy from ${dockerEnvRel}.example)`);
  }
  const vars = readEnvFile(abs);
  const missing = requiredKeys.filter((k) => !String(vars[k] ?? "").trim());
  if (missing.length) {
    throw new Error(
      `Missing required keys in ${dockerEnvRel}: ${missing.join(", ")}`,
    );
  }
  return vars;
}

/** Apps listed in JSON that also have a block in this environment. */
export function listEnvApps(envName = "local") {
  const raw = readConfig();
  const name = envName === "prod" ? "production" : envName;
  const block = raw.environments?.[name];
  if (!block) {
    throw new Error(
      `Unknown environment: ${name}. Known: ${Object.keys(raw.environments).join(", ")}`,
    );
  }
  return raw.apps.filter((a) => appBlock(block, a));
}

function expandServices(raw, envBlock, selectedApps, composeRel, composeServices) {
  const set = new Set();

  function addName(name) {
    if (set.has(name)) return;
    assertInCompose([name], composeServices, composeRel);
    set.add(name);
    const block = appBlock(envBlock, name);
    const requires = block?.requires;
    if (requires && !Array.isArray(requires)) {
      throw new Error(`${name}.requires must be an array`);
    }
    if (Array.isArray(requires)) {
      for (const n of requires) addName(n);
    }
  }

  for (const app of selectedApps) {
    if (!raw.apps.includes(app)) {
      throw new Error(`Unknown app "${app}". Known apps: ${raw.apps.join(", ")}`);
    }
    if (!appBlock(envBlock, app)) {
      throw new Error(`App "${app}" is not defined in this environment`);
    }
    // Static apps are built into files the gateway serves — no container.
    if (appBlock(envBlock, app).static) continue;
    addName(app);
  }
  if (appBlock(envBlock, "gateway") && selectedApps.length) {
    assertInCompose(["gateway"], composeServices, composeRel);
    set.add("gateway");
  }
  return raw.serviceOrder.filter((s) => set.has(s));
}

function padVolumes(list, n, filler) {
  const out = [...list];
  while (out.length < n) out.push(filler);
  return out.slice(0, n);
}

function toVol(p, envDir, fallback) {
  if (!p) return fallback;
  if (p.startsWith("env/") || p.includes("/")) return `../${p}`;
  return `../${envDir}/${p}`;
}

/**
 * An app's env file is mounted through its **directory**, not as a single
 * file. A single-file bind pins the inode the container started with, and
 * editors save by replacing the file — so edits never reached the container.
 * With the folder mounted, the next process start reads the current file.
 *
 * Returns the volume and the in-container path the app reads (`ENV_FILE`).
 * No env file → the padding volume and the app's default path.
 */
function envMount(p, envDir, fallback, app) {
  const hostFile = toVol(p, envDir, null);
  if (!hostFile) {
    return { volume: fallback, path: `/app/env/${app}.env` };
  }
  const mountDir = `/app/env-host/${app}`;
  return {
    volume: `${dirname(hostFile)}:${mountDir}:ro`,
    path: `${mountDir}/${basename(hostFile)}`,
  };
}

/**
 * Bind repo node_modules only when environment name is local.
 * Do not use buildTarget / NODE_ENV=development — a host env can also be those.
 */
function volumeSlots(cfg) {
  const envDir = cfg.envDir || "env";
  const pad = "server_logs:/tmp/.compose-pad";
  const serverEnv = envMount(cfg.serverEnv, envDir, pad, "server");
  const clientEnv = envMount(cfg.clientEnv, envDir, pad, "client");
  const websiteEnv = envMount(cfg.websiteEnv, envDir, pad, "website");
  const mcpEnv = envMount(cfg.mcpEnv, envDir, pad, "mcp");
  const isLocal = cfg.name === "local";

  if (isLocal) {
    return {
      server: padVolumes(
        [
          "../server:/app/server",
          "../contracts:/app/contracts",
          "../package.json:/app/package.json",
          "../pnpm-workspace.yaml:/app/pnpm-workspace.yaml",
          "../.npmrc:/app/.npmrc:ro",
          serverEnv.volume,
          "../node_modules:/app/node_modules",
        ],
        11,
        pad,
      ),
      client: padVolumes(
        [
          "../client:/app/client",
          "../contracts:/app/contracts",
          "../package.json:/app/package.json",
          "../pnpm-workspace.yaml:/app/pnpm-workspace.yaml",
          "../.npmrc:/app/.npmrc:ro",
          clientEnv.volume,
          "../node_modules:/app/node_modules",
        ],
        10,
        pad,
      ),
      website: padVolumes(
        [
          "../website:/app/website",
          "../package.json:/app/package.json",
          "../pnpm-workspace.yaml:/app/pnpm-workspace.yaml",
          "../.npmrc:/app/.npmrc:ro",
          websiteEnv.volume,
          "../node_modules:/app/node_modules",
        ],
        8,
        pad,
      ),
      mcp: padVolumes(
        [
          "../mcp:/app/mcp",
          "../package.json:/app/package.json",
          "../pnpm-workspace.yaml:/app/pnpm-workspace.yaml",
          "../.npmrc:/app/.npmrc:ro",
          mcpEnv.volume,
          "../node_modules:/app/node_modules",
        ],
        8,
        pad,
      ),
    };
  }

  return {
    server: padVolumes(
      [serverEnv.volume, "server_logs:/app/logs", "server_uploads:/app/public/uploads"],
      11,
      pad,
    ),
    client: padVolumes([clientEnv.volume], 10, pad),
    website: padVolumes(
      [websiteEnv.volume],
      8,
      pad,
    ),
    mcp: padVolumes([mcpEnv.volume], 8, pad),
  };
}

function gatewayNginxTemplate(isLocal, clientMode) {
  if (isLocal) return "./nginx-gateway.conf.template";
  if (clientMode === "nest" || clientMode === "ssr") {
    return "./nginx-gateway.nest.conf.template";
  }
  return "./nginx-gateway.static.conf.template";
}

/**
 * @param {string} [name]
 * @param {{ apps?: string[] }} [opts] apps must be set — never default to all
 */
export function loadDockerEnvironment(name = "local", opts = {}) {
  const raw = readConfig();
  const envName = name === "prod" ? "production" : name;
  const envBlock = raw.environments?.[envName];
  if (!envBlock || typeof envBlock !== "object") {
    throw new Error(
      `Unknown environment: ${name}. Known: ${Object.keys(raw.environments).join(", ")}`,
    );
  }

  const composeRel = envBlock.compose || raw.compose || "docker/compose.yml";
  const composeServices = listComposeServices(composeRel);
  const definedApps = raw.apps.filter((a) => appBlock(envBlock, a));

  if (!Array.isArray(opts.apps) || !opts.apps.length) {
    throw new Error("Pick at least one service");
  }
  const selectedApps = opts.apps.filter((a) => definedApps.includes(a));
  if (!selectedApps.length) {
    throw new Error(
      `None of [${opts.apps.join(", ")}] are apps in environment ${envName}`,
    );
  }

  const server = appBlock(envBlock, "server");
  const client = appBlock(envBlock, "client");
  const website = appBlock(envBlock, "website");
  const mcp = appBlock(envBlock, "mcp");
  const dockerEnv = envBlock.dockerEnv;
  if (!dockerEnv) {
    throw new Error(`environments.${envName}.dockerEnv is required`);
  }
  const dockerVars = requireDockerEnvKeys(dockerEnv, raw.dockerEnvRequired);

  const services = expandServices(
    raw,
    envBlock,
    selectedApps,
    composeRel,
    composeServices,
  );

  return {
    name: envName,
    root,
    compose: composeRel,
    envDir: envBlock.envDir || raw.envDir || "env",
    dockerEnv,
    dockerVars,
    apps: selectedApps,
    definedApps,
    services,
    composeServices: [...composeServices],
    jsonApps: raw.apps,
    serviceOrder: raw.serviceOrder,
    serverEnv: server?.env || "",
    clientEnv: client?.env || "",
    websiteEnv: website?.env || "",
    mcpEnv: mcp?.env || "",
    serverBuildTarget: server?.buildTarget || "runtime",
    clientBuildTarget: client?.buildTarget || "runtime",
    websiteBuildTarget: website?.buildTarget || "runtime",
    mcpBuildTarget: mcp?.buildTarget || "runtime",
    serverNodeEnv: server?.nodeEnv || "production",
    clientNodeEnv: client?.nodeEnv || "production",
    websiteNodeEnv: website?.nodeEnv || "production",
    mcpNodeEnv: mcp?.nodeEnv || "production",
    serverRestart: server?.restart || "unless-stopped",
    clientRestart: client?.restart || "unless-stopped",
    websiteRestart: website?.restart || "unless-stopped",
    mcpRestart: mcp?.restart || "unless-stopped",
    gatewayRestart: appBlock(envBlock, "gateway")?.restart || "unless-stopped",
    clientMode: client?.clientMode || "nginx",
    projectName: dockerVars.COMPOSE_PROJECT_NAME,
    staticApps: definedApps.filter((a) => appBlock(envBlock, a).static),
    static: raw.static || {},
    migrate: server?.migrate || null,
  };
}

export function composeProcessEnv(cfg, extra = {}) {
  const vols = volumeSlots(cfg);
  const isLocal = cfg.name === "local";
  const clientMode = cfg.clientMode || "nginx";
  const env = {
    ...cfg.dockerVars,
    COMPOSE_PROJECT_NAME: cfg.projectName,
    BUILD_TARGET: isLocal ? "dev" : "runtime",
    SERVER_BUILD_TARGET: cfg.serverBuildTarget,
    CLIENT_BUILD_TARGET: cfg.clientBuildTarget,
    WEBSITE_BUILD_TARGET: cfg.websiteBuildTarget,
    MCP_BUILD_TARGET: cfg.mcpBuildTarget,
    CLIENT_MODE: clientMode,
    NODE_ENV: isLocal ? "development" : "production",
    SERVER_NODE_ENV: cfg.serverNodeEnv,
    CLIENT_NODE_ENV: cfg.clientNodeEnv,
    WEBSITE_NODE_ENV: cfg.websiteNodeEnv,
    MCP_NODE_ENV: cfg.mcpNodeEnv,
    RESTART_POLICY: isLocal ? "no" : "unless-stopped",
    SERVER_RESTART: cfg.serverRestart,
    CLIENT_RESTART: cfg.clientRestart,
    WEBSITE_RESTART: cfg.websiteRestart,
    MCP_RESTART: cfg.mcpRestart,
    GATEWAY_RESTART: cfg.gatewayRestart,
    IMAGE_SUFFIX: isLocal ? "-dev" : "",
    SERVER_ENV_FILE: cfg.serverEnv || "",
    CLIENT_ENV_FILE: cfg.clientEnv || "",
    WEBSITE_ENV_FILE: cfg.websiteEnv || "",
    MCP_ENV_FILE: cfg.mcpEnv || "",
    GATEWAY_NGINX_TEMPLATE: gatewayNginxTemplate(isLocal, clientMode),
    GATEWAY_CLIENT_STATIC: `../${cfg.static.client.to}`,
    GATEWAY_WEBSITE_STATIC: `../${cfg.static.website.to}`,
    CLIENT_STATIC_DIR: isLocal ? "" : "/app/client-static",
    GATEWAY_APP_UPSTREAM:
      clientMode === "nest"
        ? `server:${cfg.dockerVars.SERVER_INTERNAL}`
        : `client:${cfg.dockerVars.CLIENT_INTERNAL}`,
    NODE_OPTIONS: `--max-old-space-size=${cfg.dockerVars.NODE_OPTIONS_MAX_OLD_SPACE_SIZE}`,
    // In-container env file each app reads (`ENV_FILE` in compose.yml).
    ...Object.fromEntries(
      ["server", "client", "website", "mcp"].map((app) => [
        `${app.toUpperCase()}_ENV_PATH`,
        envMount(cfg[`${app}Env`], cfg.envDir || "env", "", app).path,
      ]),
    ),
    ...extra,
  };

  vols.server.forEach((v, i) => {
    env[`V_SERVER_${i + 1}`] = v;
  });
  vols.client.forEach((v, i) => {
    env[`V_CLIENT_${i + 1}`] = v;
  });
  vols.website.forEach((v, i) => {
    env[`V_WEBSITE_${i + 1}`] = v;
  });
  vols.mcp.forEach((v, i) => {
    env[`V_MCP_${i + 1}`] = v;
  });
  return env;
}

export function composeArgs(cfg) {
  const publishFile = writePublishPortsCompose(cfg, cfg.root || root);
  return [
    "compose",
    "--env-file",
    cfg.dockerEnv,
    "-f",
    cfg.compose,
    "-f",
    publishFile,
  ];
}

/**
 * Env files an environment reads, each paired with the example it is
 * created from (`<file>.example`, e.g. env/staging/server.env.example).
 * `apps` narrows to those apps' files; `docker: false` leaves out docker.env.
 */
export function listEnvFiles(envName, { apps, docker = true } = {}) {
  const raw = readConfig();
  const name = envName === "prod" ? "production" : envName;
  const block = raw.environments?.[name];
  if (!block) throw new Error(`Unknown environment: ${name}`);
  const files = [
    docker && block.dockerEnv,
    ...(apps ?? raw.apps).map((app) => appBlock(block, app)?.env),
  ].filter(Boolean);
  return files.map((file) => ({ file, example: `${file}.example` }));
}

/** Cache folders per app (`cache` in environments.json). */
export function listCacheDirs() {
  return readConfig().cache || {};
}

export function listDockerEnvironments() {
  return Object.keys(readConfig().environments || {});
}

export { root as dockerEnvRoot, configPath as dockerEnvConfigPath };

/**
 * `server.migrate.cmd` is the `migration:run` command; revert/show swap that
 * token. Generate needs the TypeScript source, so it only works locally.
 */
export function migrationCommand(cfg, mode = "run", name = "auto") {
  if (!cfg.migrate?.cmd?.length) {
    throw new Error(`environments.${cfg.name}.server.migrate is not set`);
  }
  const cmd = cfg.migrate.cmd.map((p) =>
    p === "migration:run" ? `migration:${mode}` : p,
  );
  if (mode !== "generate") return cmd;
  if (cfg.name !== "local") throw new Error("migration:generate only runs locally");
  return [...cmd, `src/migrations/${name}`];
}
