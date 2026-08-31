import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { repoRoot } from "../lib/guard.mjs";
import { pickPreset } from "../lib/prompt.mjs";

export async function remoteCmd() {
  const hostsPath = resolve(repoRoot(), "deploy/hosts.json");
  if (!existsSync(hostsPath)) {
    throw new Error("Remote hosts are not configured yet (need deploy/hosts.json)");
  }
  const hosts = JSON.parse(readFileSync(hostsPath, "utf8"));
  const names = Object.keys(hosts.hosts || {});
  if (!names.length) {
    throw new Error("deploy/hosts.json has no hosts");
  }
  const action = await pickPreset("Remote action", [
    { key: "1", label: "Status", cmd: "status" },
    { key: "2", label: "Deploy", cmd: "deploy" },
    { key: "3", label: "Start", cmd: "start" },
    { key: "4", label: "Reload", cmd: "env" },
    { key: "5", label: "Stop", cmd: "stop" },
    { key: "6", label: "Logs", cmd: "logs" },
    { key: "7", label: "Clear cache", cmd: "clear-cache" },
    { key: "8", label: "Clean", cmd: "clean" },
    { key: "9", label: "Pull", cmd: "pull" },
  ]);
  throw new Error(
    `Remote "${action.cmd}" is listed. Fill hosts in deploy/hosts.json and add scripts/remote.mjs in a later step. Known hosts: ${names.join(", ")}`,
  );
}
