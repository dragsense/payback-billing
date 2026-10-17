const webpack = require("webpack");
const nodeExternals = require("webpack-node-externals");

// Nest's default webpack config spawns fork-ts-checker — a second full TS
// program (~0.5–1 GB, --max-old-space-size=2048). Only run it for `pnpm build`
// (NODE_ENV=production) or TYPECHECK=true; dev watch relies on the editor.
const typecheck =
  process.env.NODE_ENV === "production"

/**
 * Nest passes its default webpack options; we merge so
 * `@payback-billing/contracts` (source-only) is bundled and rebuilds on edit.
 *
 * Docker / WSL bind mounts often drop inotify events — set WATCHPACK_POLLING.
 */
module.exports = (options) => {
  const polling =
    process.env.WATCHPACK_POLLING === "true" ||
    process.env.WATCHPACK_POLLING === "1" ||
    process.env.CHOKIDAR_USEPOLLING === "true" ||
    process.env.CHOKIDAR_USEPOLLING === "1";
  const pollMs = Number(process.env.WATCHPACK_POLL_INTERVAL || 250);

  const rules = (options.module?.rules ?? []).map((rule) => {
    if (!rule || !rule.test || !String(rule.test).includes("tsx?")) {
      return rule;
    }
    return {
      ...rule,
      exclude: /node_modules\/(?!@payback-billing\/contracts)/,
    };
  });

  return {
    ...options,
    // `data-source` is built beside `main` so migrations can run from `dist`
    // (images without `src`) — `pnpm migration:run:built` / the deploy migrate step.
    entry: {
      main: options.entry,
      "data-source": "./src/database/data-source.ts",
    },
    output: {
      ...options.output,
      filename: "[name].js",
      // Export the entry so `typeorm -d dist/data-source.js` can load the DataSource.
      library: { type: "commonjs2" },
    },
    module: {
      ...options.module,
      rules,
    },
    plugins: [
      ...(options.plugins ?? []).filter(
        (p) => typecheck || p?.constructor?.name !== "ForkTsCheckerWebpackPlugin",
      ),
      new webpack.IgnorePlugin({
        checkResource(resource) {
          return resource === "@fastify/static";
        },
      }),
    ],
    externals: [
      nodeExternals({
        allowlist: [/^@payback-billing\/contracts($|\/)/],
      }),
    ],
    resolve: {
      ...options.resolve,
      conditionNames: ["development", "import", "require", "node", "default"],
      extensionAlias: {
        ...(options.resolve?.extensionAlias ?? {}),
        ".js": [".ts", ".js"],
      },
    },
    watchOptions: {
      ...(options.watchOptions ?? {}),
      ignored: /node_modules/,
      aggregateTimeout: 300,
      ...(polling ? { poll: Number.isFinite(pollMs) ? pollMs : 250 } : {}),
    },
  };
};