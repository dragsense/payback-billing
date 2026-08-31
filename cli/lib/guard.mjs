import { existsSync, copyFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { c } from "./color.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export const LOCAL_ENV_FILES = [
  "env/docker.env",
  "env/server.env",
  "env/client.env",
  "env/website.env",
  "env/mcp.env",
];

export function repoRoot() {
  return root;
}

export function copyExampleIfMissing(rel) {
  const dest = resolve(root, rel);
  const example = `${dest}.example`;
  if (!existsSync(dest) && existsSync(example)) {
    copyFileSync(example, dest);
    console.log(`${c.dim}created ${rel}${c.reset}`);
  }
}

/** Copy `env/*.example` → `env/*.env`. Missing files always. Overwrite only when asked. */
export function writeLocalEnvFiles({ overwrite = false } = {}) {
  for (const f of LOCAL_ENV_FILES) {
    const dest = resolve(root, f);
    const example = `${dest}.example`;
    if (!existsSync(example)) continue;
    const had = existsSync(dest);
    if (had && !overwrite) {
      console.log(`${c.dim}skip ${f}${c.reset}`);
      continue;
    }
    copyFileSync(example, dest);
    console.log(
      had
        ? `${c.green}✓ ${f}${c.reset} ${c.dim}(from example)${c.reset}`
        : `${c.dim}created ${f}${c.reset}`,
    );
  }
}

export function ensureLocalEnvFiles() {
  for (const f of LOCAL_ENV_FILES) copyExampleIfMissing(f);
}

export function run(command, args, { extraEnv = {}, inherit = true } = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: inherit ? "inherit" : "pipe",
      env: { ...process.env, ...extraEnv },
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolveRun();
      else reject(new Error(`${command} exited ${code}`));
    });
  });
}

export async function requireDocker() {
  try {
    await run("docker", ["info"], { inherit: false });
  } catch {
    throw new Error("Docker is not available");
  }
}
