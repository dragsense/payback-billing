import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export function profilePath(root) {
  return resolve(root, ".profile");
}

export function readLastServices(root) {
  const p = profilePath(root);
  if (!existsSync(p)) return [];
  try {
    const raw = JSON.parse(readFileSync(p, "utf8"));
    return Array.isArray(raw.services) ? raw.services : [];
  } catch {
    return [];
  }
}

export function writeLastServices(root, services) {
  writeFileSync(
    profilePath(root),
    `${JSON.stringify({ services }, null, 2)}\n`,
  );
}
