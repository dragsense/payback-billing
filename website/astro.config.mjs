import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const websiteDir = path.dirname(fileURLToPath(import.meta.url));

function parseEnvFile(filePath) {
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    const key = t.slice(0, i).trim();
    let value = t.slice(i + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function loadWebsiteEnv() {
  const candidates = [
    process.env.ENV_FILE,
    "/app/env/website.env",
    path.resolve(websiteDir, "../env/website.env"),
    path.resolve(process.cwd(), "../env/website.env"),
    path.resolve(process.cwd(), "env/website.env"),
  ].filter((p) => Boolean(p));

  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    parseEnvFile(file);
    return;
  }
}

loadWebsiteEnv();

function watchPolling() {
  const enabled =
    process.env.CHOKIDAR_USEPOLLING === "true" ||
    process.env.CHOKIDAR_USEPOLLING === "1";
  if (!enabled) return {};
  const interval = Number(process.env.WATCHPACK_POLL_INTERVAL || 250);
  return {
    usePolling: true,
    interval: Number.isFinite(interval) ? interval : 250,
  };
}

export default defineConfig({
  integrations: [react()],
  output: "static",
  server: {
    host: "0.0.0.0",
    port: 4321,
  },
  vite: {
    envDir: path.resolve(websiteDir, "../env"),
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "@": path.join(websiteDir, "src"),
      },
    },
    server: {
      host: "0.0.0.0",
      watch: watchPolling(),
    },
  },
});
