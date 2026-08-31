import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { c } from "../lib/color.mjs";
import { ask, pickPreset } from "../lib/prompt.mjs";
import { repoRoot, run } from "../lib/guard.mjs";

export async function addPkgCmd(argv) {
  const { listEnvApps } = await import("../../scripts/docker-env.mjs");
  const options = listEnvApps("local").filter((a) =>
    existsSync(resolve(repoRoot(), a, "package.json")),
  );
  if (!options.length) {
    throw new Error("Packages are not set up yet");
  }

  const flags = argv.filter((a) => a.startsWith("-"));
  const rest = argv.filter((a) => !a.startsWith("-"));
  let app = rest.find((a) => options.includes(a));
  const pkgTokens = rest.filter((a) => a !== app);
  if (!app) {
    const picked = await pickPreset(
      "Add npm package to",
      options.map((name, i) => ({ key: String(i + 1), label: name, app: name })),
    );
    app = picked.app;
  }
  const pkgName = pkgTokens[0] || (await ask(`${c.cyan}Package name:${c.reset} `));
  if (!pkgName) throw new Error("Package name required");

  let dev = flags.includes("-D") || flags.includes("--save-dev");
  if (!flags.length && !pkgTokens.length) {
    dev =
      (await ask(`${c.cyan}devDependency? [y/N]:${c.reset} `)).toLowerCase() ===
      "y";
  }

  const filter = `@payback-billing/${app}`;
  const args = ["--filter", filter, "add"];
  if (dev) args.push("-D");
  args.push(pkgName);

  console.log(`\n${c.green}▸ pnpm ${args.join(" ")}${c.reset}\n`);
  await run("pnpm", args);
  console.log(`
${c.green}✓ added ${pkgName}${c.reset} → ${filter}
${c.dim}env local bind-mounts host node_modules — no install in Docker.${c.reset}
`);
}
