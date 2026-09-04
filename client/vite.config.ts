import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseEnvFile(filePath: string): Record<string, string> {
  const out: Record<string, string> = {};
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
    out[key] = value;
  }
  return out;
}

/** Docker: ENV_FILE or /app/env/client.env. Host: repo env/client.env. */
function loadClientEnv(): Record<string, string> {
  const candidates = [
    process.env.ENV_FILE,
    "/app/env/client.env",
    path.resolve(__dirname, "../env/client.env"),
    path.resolve(process.cwd(), "../env/client.env"),
    path.resolve(process.cwd(), "env/client.env"),
  ].filter((p): p is string => Boolean(p));

  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    return parseEnvFile(file);
  }
  return {};
}

function viteEnvDefine(env: Record<string, string>): Record<string, string> {
  const define: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    if (key.startsWith("VITE_")) {
      define[`import.meta.env.${key}`] = JSON.stringify(value);
    }
  }
  return define;
}

/**
 * Docker/WSL bind mounts may drop inotify — enable polling only when needed.
 * Compose default CHOKIDAR_USEPOLLING=false (native FS events). Set true if edits/deletes miss.
 */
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

export default defineConfig(({ command }) => {
  const clientEnv = loadClientEnv();
  for (const [key, value] of Object.entries(clientEnv)) {
    process.env[key] = value;
  }

  const gatewayPort = Number(process.env.GATEWAY_EXPOSE || 8088);

  return {
    envDir: path.resolve(__dirname, "../env"),
    // Trailing slash required — RR critical CSS is `${base}@react-router/critical.css`.
    // Without it, href becomes `/app@react-router/...` (404) and HydrateFallback is unstyled.
    base: "/app/",
    plugins: [tailwindcss(), reactRouter()],
    define: {
      ...viteEnvDefine(clientEnv),
    },
    resolve: {
      tsconfigPaths: true,
      conditions:
        command === "serve"
          ? ["development", "import", "module", "browser", "default"]
          : undefined,
    },
    optimizeDeps: {
      exclude: ["@payback-billing/contracts"],
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      watch: watchPolling(),
      // Browser hits the gateway, not container :5173 — HMR websocket must use that port.
      hmr: {
        host: "localhost",
        clientPort: Number.isFinite(gatewayPort) ? gatewayPort : 8088,
        path: "/app/",
      },
    },
  };
});
