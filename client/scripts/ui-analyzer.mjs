#!/usr/bin/env node
/**
 * UI analyzer — advisory, never fails a build.
 *
 * Reports feature files that import a `~/components/ui` primitive which now
 * has a shared layout-ui surface. Primitives without a shared equivalent
 * (Button, Input, Badge, …) are deliberately NOT flagged — importing those
 * directly is fine.
 *
 * Usage: node client/scripts/ui-analyzer.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const CLIENT_ROOT = resolve(import.meta.dirname, "..");
const FEATURES_DIR = join(CLIENT_ROOT, "app", "features");

/** Primitive → what to use instead. */
const SUPERSEDED = {
  dialog: "Modal / Confirm from ~/components/layout-ui",
  sheet: "ModalSheet from ~/components/layout-ui",
  table: "DataTable from ~/components/layout-ui",
  skeleton: "the *Skeleton family from ~/components/layout-ui",
};

const IMPORT_RE = /from\s+["']~\/components\/ui\/([a-z-]+)["']/g;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.tsx?$/.test(entry)) out.push(full);
  }
  return out;
}

function main() {
  let files;
  try {
    files = walk(FEATURES_DIR);
  } catch {
    console.error(`ui-analyzer: no features directory at ${FEATURES_DIR}`);
    return;
  }

  const findings = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const lines = source.split("\n");

    for (const match of source.matchAll(IMPORT_RE)) {
      const primitive = match[1];
      const suggestion = SUPERSEDED[primitive];
      if (!suggestion) continue;

      const line =
        lines.findIndex((text) => text.includes(`components/ui/${primitive}`)) + 1;
      findings.push({
        file: relative(CLIENT_ROOT, file).replace(/\/g, "/"),
        line,
        primitive,
        suggestion,
      });
    }
  }

  if (findings.length === 0) {
    console.log("ui-analyzer: no feature file bypasses a shared layout-ui surface.");
    return;
  }

  console.log(
    `ui-analyzer: ${findings.length} import(s) could use a shared layout-ui surface\n`,
  );
  for (const finding of findings) {
    console.log(`  ${finding.file}:${finding.line}`);
    console.log(`    ui/${finding.primitive} → ${finding.suggestion}\n`);
  }
  console.log("Advisory only — direct ui/* imports are still allowed.");
}

main();
