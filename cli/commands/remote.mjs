import { c } from "../lib/color.mjs";
import { run } from "../lib/guard.mjs";
import { askYesNo, pickApps, pickPreset } from "../lib/prompt.mjs";

const ACTIONS = [
  { label: "Deploy", cmd: "deploy", apps: true, detail: "Prepare host, upload env, build + start picked apps." },
  { label: "Status", cmd: "status", detail: "Containers + Docker disk on the host." },
  { label: "Start", cmd: "start", apps: true },
  { label: "Reload", cmd: "reload", apps: true, detail: "Recreate picked apps — re-reads env files." },
  { label: "Stop", cmd: "stop", apps: true, detail: "Containers kept." },
  { label: "Logs", cmd: "logs", apps: true, detail: "Ctrl+C detaches." },
  { label: "Migrate", cmd: "migrate", detail: "TypeORM migrations in the running server." },
  { label: "Upload env", cmd: "env", apps: true, detail: "env/<env>/*.env → host, then reload." },
  { label: "Download env", cmd: "pull-env", detail: "Host env files → env/<env>/." },
  { label: "Pull", cmd: "pull", detail: "git sync only (env/ kept)." },
  { label: "Backup", cmd: "backup", detail: "Pick database / uploads / redis / logs → backups/<host>-<timestamp>/ here." },
  { label: "Clean", cmd: "clean", apps: true, detail: "Remove picked containers (--images / --volumes to go further)." },
].map((a, i) => ({ ...a, key: String(i + 1) }));

/**
 * pnpm remote [host] [action] [apps…] [flags] — anything missing is asked.
 * The work happens in scripts/remote.mjs (laptop side + SSH re-exec).
 */
export async function remoteCmd(argv = []) {
  const { listHosts, BACKUP_PARTS } = await import("../../scripts/remote.mjs");
  const { listEnvApps } = await import("../../scripts/docker-env.mjs");
  const hosts = listHosts();
  if (!hosts.length) throw new Error("deploy/hosts.json has no hosts");

  const words = argv.filter((a) => !a.startsWith("-"));
  const flags = argv.filter((a) => a.startsWith("-"));

  let target = hosts.find((h) => h.name === words[0]);
  if (target) words.shift();
  else {
    const picked = await pickPreset(
      "Which host?",
      hosts.map((h, i) => ({
        key: String(i + 1),
        label: `${h.name}${h.isDefault ? " (default)" : ""}`,
        detail: `environments.${h.env}`,
        cmd: h.name,
      })),
    );
    target = hosts.find((h) => h.name === picked.cmd);
  }
  const { name: host, env: envName } = target;

  let action = ACTIONS.find((a) => a.cmd === words[0]);
  if (action) words.shift();
  else action = await pickPreset(`Remote action on ${host}`, ACTIONS);

  let apps = words;
  if (action.apps && !apps.length && !flags.includes("--all")) {
    apps = await pickApps(`Which apps on ${host} (${envName})?`, listEnvApps(envName));
  }
  if (action.cmd === "backup" && !apps.length && !flags.includes("--all")) {
    apps = await pickApps(`What to back up from ${host}?`, BACKUP_PARTS);
  }
  if (
    action.cmd === "deploy" &&
    apps.includes("server") &&
    !flags.includes("--migrate") &&
    (await askYesNo([], "--migrate", "Run migrations after the server starts?", "default No"))
  ) {
    flags.push("--migrate");
  }

  console.log(`${c.cyan}remote${c.reset}  ${host} ${action.cmd} ${apps.join(" ")} ${flags.join(" ")}`);
  await run("node", ["scripts/remote.mjs", "--host", host, "--action", action.cmd, ...apps, ...flags]);
}
