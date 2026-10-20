#!/usr/bin/env node
/**
 * payback-billing CLI — pnpm tpl
 *
 *   pnpm tpl              menu
 *   pnpm tpl start        skip menu (still pick services unless listed)
 *
 * Do not use pnpm setup / restart / pkg / deploy (reserved).
 */
import { c } from "./lib/color.mjs";
import { pickPreset } from "./lib/prompt.mjs";
import {
  buildCmd,
  cleanCmd,
  clearCacheCmd,
  installCmd,
  logsCmd,
  restartCmd,
  setupCmd,
  startCmd,
  stopCmd,
} from "./commands/local.mjs";
import { addPkgCmd } from "./commands/pkg.mjs";
import { migrateCmd } from "./commands/migrate.mjs";
import { remoteCmd } from "./commands/remote.mjs";
import { typecheckCmd } from "./lib/checks.mjs";

const ACTION_PRESETS = [
  {
    key: "1",
    label: "Bootstrap",
    detail: "Install + compose build. Asks env from examples, prune, volumes, start, migrate.",
    cmd: "setup",
  },
  {
    key: "2",
    label: "Start",
    detail: "Pick apps. Starts those apps plus requires[] from environments.json (must exist in compose).",
    cmd: "start",
  },
  {
    key: "3",
    label: "Reload",
    detail: "Recreate picked services. Same images. Containers kept.",
    cmd: "restart",
  },
  {
    key: "4",
    label: "Stop",
    detail: "Stop picked services. Containers kept. Use Clean to remove.",
    cmd: "stop",
  },
  {
    key: "5",
    label: "Logs",
    detail: "Follow logs. Ctrl+C detaches; does not stop containers.",
    cmd: "logs",
  },
  {
    key: "6",
    label: "Build",
    detail: "compose build <app> only — never a nameless compose build. Sequential if several.",
    cmd: "build",
  },
  {
    key: "7",
    label: "Add npm package",
    detail: "Add a dependency on the host. Env local bind-mounts it — no Docker install.",
    cmd: "pkg",
  },
  {
    key: "8",
    label: "Migrate",
    detail: "TypeORM migrate on the server (after scaffold).",
    cmd: "migrate",
  },
  {
    key: "9",
    label: "Remote",
    detail: "SSH host from deploy/hosts.json.",
    cmd: "remote",
  },
  {
    key: "10",
    label: "Clear cache",
    detail: "Remove dist/.vite/.astro caches for picked apps.",
    cmd: "clear-cache",
  },
  {
    key: "11",
    label: "Clean",
    detail: "Remove containers for picked services.",
    cmd: "clean",
  },
  {
    key: "12",
    label: "Install deps",
    detail: "pnpm install --filter for picked apps on the host. Env local bind-mounts it — no Docker install.",
    cmd: "install-deps",
  },
  {
    key: "13",
    label: "Typecheck",
    detail: "tsc --noEmit for picked packages: contracts, server, client, mcp, website.",
    cmd: "typecheck",
  },
];

function help() {
  console.log(`
${c.cyan}${c.bold}payback-billing${c.reset} — one menu, or direct scripts

  ${c.cyan}pnpm tpl${c.reset}                 ask what to do
  ${c.cyan}pnpm bootstrap|start|reload|stop|logs|build|add-pkg|migrate|remote|typecheck|clear-cache|clean|install-deps${c.reset}

${c.dim}Do not use \`pnpm setup\`, \`pnpm restart\`, \`pnpm pkg\`, or \`pnpm deploy\`. Use bootstrap / reload / add-pkg / remote.${c.reset}

  Always pick services (never implicit all). Explicit: pnpm start server  ·  pnpm start all
  requires[] lives in docker/environments.json and must match compose service names.
  Laptop env id is local (not dev/development). Bind-mounts apply only to that name.

Config: ${c.dim}docker/environments.json${c.reset} · ${c.dim}env/docker.env${c.reset} · ${c.dim}deploy/hosts.json${c.reset}
Docs: plans/cli.md
`);
}

async function dispatch(cmd, argv) {
  switch (cmd) {
    case "help":
    case "-h":
    case "--help":
      help();
      return;
    case "setup":
    case "bootstrap":
      await setupCmd(argv);
      return;
    case "start":
      await startCmd(argv);
      return;
    case "stop":
      await stopCmd(argv);
      return;
    case "restart":
    case "reload":
      await restartCmd(argv);
      return;
    case "logs":
      await logsCmd(argv);
      return;
    case "build":
      await buildCmd(argv);
      return;
    case "clean":
      await cleanCmd(argv);
      return;
    case "clear-cache":
    case "cache":
      await clearCacheCmd(argv);
      return;
    case "pkg":
    case "add-pkg":
      await addPkgCmd(argv);
      return;
    case "install-deps":
      await installCmd(argv);
      return;
    case "typecheck":
      await typecheckCmd(argv);
      return;
    case "migrate":
      await migrateCmd(argv);
      return;
    case "remote":
      await remoteCmd(argv);
      return;
    default:
      console.error(`${c.red}Unknown:${c.reset} ${cmd}\n`);
      help();
      process.exit(1);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  try {
    if (argv.length === 0 || argv[0] === "menu") {
      const action = await pickPreset("What do you want to do?", ACTION_PRESETS);
      await dispatch(action.cmd, []);
      return;
    }
    await dispatch(argv[0], argv.slice(1));
  } catch (err) {
    console.error(`\n${c.red}${err instanceof Error ? err.message : err}${c.reset}`);
    process.exit(1);
  }
}

main();
