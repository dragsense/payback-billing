const webpack = require("webpack");
const nodeExternals = require("webpack-node-externals");

/**
 * Nest default webpack options are merged here.
 * @payback-billing/contracts is source-only (src/index.ts). Always bundle it
 * so edits rebuild in dev and production never require() a dist.
 *
 * Compose defaults to native FS events. Set WATCHPACK_POLLING / CHOKIDAR_USEPOLLING
 * when Docker Desktop / WSL drops inotify.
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
    module: {
      ...options.module,
      rules,
    },
    plugins: [
      ...(options.plugins ?? []),
      // Express app — @nestjs/swagger optionally requires Fastify static.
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
