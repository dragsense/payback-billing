/**
 * *_INTERNAL = Docker network. *_EXPOSE = optional host publish.
 * Overlay docker/.compose-publish.yml is generated from docker.env.
 * Compose service NAME → NAME_EXPOSE + NAME_INTERNAL. Set NAME_EXPOSE to publish.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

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

function composeServiceNames(composeAbs) {
  if (!existsSync(composeAbs)) return [];
  const names = [];
  let inServices = false;
  for (const line of readFileSync(composeAbs, "utf8").split(/\n/)) {
    if (/^services:\s*$/.test(line)) {
      inServices = true;
      continue;
    }
    if (inServices && /^[a-zA-Z]/.test(line)) inServices = false;
    if (!inServices) continue;
    const m = line.match(/^  ([a-zA-Z0-9_-]+):\s*$/);
    if (m) names.push(m[1]);
  }
  return names;
}

function definedPort(vars, key) {
  if (!(key in vars)) return null;
  const raw = String(vars[key] ?? "").trim();
  if (!raw) return null;
  const host = raw.includes(":") ? raw.split(":")[0].trim() : raw;
  return /^\d+$/.test(host) ? host : null;
}

function servicePrefix(service) {
  return service.toUpperCase().replace(/-/g, "_");
}

export function collectPublishBindings(
  cfg,
  services = null,
  rootDir = process.cwd(),
) {
  const vars = readEnvFile(resolve(rootDir, cfg.dockerEnv || "env/docker.env"));
  const want = services ? new Set(services) : null;
  const composeRel = cfg.compose || "docker/compose.yml";
  const names = cfg.composeServices?.length
    ? cfg.composeServices
    : composeServiceNames(resolve(rootDir, composeRel));
  const out = [];

  for (const service of names) {
    if (want && !want.has(service)) continue;
    const prefix = servicePrefix(service);
    const host = definedPort(vars, `${prefix}_EXPOSE`);
    if (!host) continue;
    const internal = definedPort(vars, `${prefix}_INTERNAL`);
    if (!internal) {
      throw new Error(
        `${prefix}_EXPOSE is set but ${prefix}_INTERNAL is missing in ${cfg.dockerEnv}`,
      );
    }
    out.push({ service, host, internal, label: service });
  }

  return out;
}

export function collectHostPorts(cfg, services, rootDir = process.cwd()) {
  return collectPublishBindings(cfg, services, rootDir).map((b) => ({
    port: b.host,
    label: b.label,
  }));
}

export function writePublishPortsCompose(cfg, rootDir) {
  const root = rootDir || cfg.root || process.cwd();
  const bindings = collectPublishBindings(cfg, null, root);
  const outPath = resolve(root, "docker/.compose-publish.yml");

  if (!bindings.length) {
    writeFileSync(
      outPath,
      "# auto-generated — no *_EXPOSE set → host publish off\nservices: {}\n",
    );
    return outPath;
  }

  const by = {};
  for (const b of bindings) {
    if (!by[b.service]) by[b.service] = [];
    by[b.service].push(`      - "${b.host}:${b.internal}"`);
  }
  let yaml =
    "# auto-generated — ports only where *_EXPOSE is set in docker.env\nservices:\n";
  for (const [svc, ports] of Object.entries(by)) {
    yaml += `  ${svc}:\n    ports:\n${ports.join("\n")}\n`;
  }
  writeFileSync(outPath, yaml);
  return outPath;
}

function dockerHolders(port) {
  const r = spawnSync(
    "docker",
    ["ps", "--format", "{{.Names}}\t{{.Ports}}"],
    { encoding: "utf8" },
  );
  if ((r.status ?? 1) !== 0) return [];
  const a = `:${port}->`;
  const b = `:${port}/`;
  const names = [];
  for (const line of (r.stdout || "").split("\n")) {
    if (!line.trim()) continue;
    const [name, ...rest] = line.split("\t");
    const ports = rest.join("\t");
    if (ports.includes(a) || ports.includes(b)) names.push(name.trim());
  }
  return names;
}

export function portConflict(projectName, port) {
  const prefix = `${projectName}-`;
  const holders = dockerHolders(port);
  if (holders.length) {
    const foreign = holders.filter((n) => !n.startsWith(prefix));
    return foreign.length ? `docker:${foreign.join(",")}` : null;
  }
  return null;
}

export function assertHostPortsAvailable(projectName, ports) {
  const conflicts = ports
    .map(({ port, label }) => {
      const who = portConflict(projectName, port);
      return who ? { port, label, who } : null;
    })
    .filter(Boolean);
  if (!conflicts.length) return;
  console.error(
    "\nHost port(s) already in use:\n" +
      conflicts.map((c) => `  ${c.label} → :${c.port} (${c.who})`).join("\n") +
      "\n",
  );
  process.exit(1);
}
