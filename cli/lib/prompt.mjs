import { createInterface } from "node:readline";
import { c } from "./color.mjs";

export function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolveAsk) => {
    rl.question(question, (answer) => {
      rl.close();
      resolveAsk(String(answer || "").trim());
    });
  });
}

/** Default No. Flags skip the prompt (`--prune-images`, `--volumes`, `--start`, `--migrate`). */
export async function askYesNo(argv, flag, label, hint) {
  if (argv.includes(flag)) return true;
  const ans = (
    await ask(
      `${c.cyan}${label}${c.reset} ${c.dim}(${hint})${c.reset} [y/N]: `,
    )
  ).toLowerCase();
  return ans === "y" || ans === "yes";
}

export async function pickPreset(title, presets) {
  console.log(`\n${c.bold}${title}${c.reset}\n`);
  for (const p of presets) {
    console.log(`  ${c.cyan}${p.key}${c.reset}) ${p.label}`);
    if (p.detail) console.log(`     ${c.dim}${p.detail}${c.reset}`);
  }
  console.log();
  const choice = await ask(`${c.cyan}Choose [1-${presets.length}]:${c.reset} `);
  const preset = presets.find((p) => p.key === choice);
  if (!preset) throw new Error(`Invalid choice: ${choice}`);
  return preset;
}

/**
 * Always require an explicit pick. Empty Enter is an error.
 * "all" is only accepted as an explicit token, never as a default.
 */
export async function pickApps(title, options, hint = []) {
  if (!options.length) throw new Error("No services to choose from");
  console.log(`\n${c.bold}${title}${c.reset}\n`);
  options.forEach((name, i) => {
    console.log(`  ${c.cyan}${i + 1}${c.reset}) ${name}`);
  });
  console.log(`  ${c.cyan}all${c.reset}) everything listed`);
  if (hint.length) {
    console.log(`\n${c.dim}Last pick: ${hint.join(", ")}${c.reset}`);
  }
  console.log(
    `\n${c.dim}Examples: 1  ·  1,3  ·  ${options.slice(0, 2).join(",")}  ·  all${c.reset}\n`,
  );
  const raw = await ask(`${c.cyan}Choose:${c.reset} `);
  const tokens = raw
    .split(/[,\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) throw new Error("Pick at least one service");
  if (tokens.some((t) => t === "all" || t === "*")) return [...options];
  const picked = [];
  for (const t of tokens) {
    if (options.includes(t)) {
      picked.push(t);
      continue;
    }
    const n = Number(t);
    if (Number.isInteger(n) && n >= 1 && n <= options.length) {
      picked.push(options[n - 1]);
      continue;
    }
    throw new Error(`Unknown / not in list: ${t}`);
  }
  return [...new Set(picked)];
}

export function appsFromArgv(argv, options) {
  const rest = argv.filter((a) => !a.startsWith("-"));
  if (!rest.length) return [];
  if (rest.includes("all") || argv.includes("--all")) return [...options];
  return [...new Set(rest.filter((a) => options.includes(a)))];
}
