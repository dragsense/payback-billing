import { join } from "node:path";

/**
 * Where a file from `server/src/assets` is at runtime.
 *
 * `nest build` copies `assets/**` (see `nest-cli.json`) into `dist`, keeping
 * its path under the tsconfig `rootDir` — which is the repo root, so the copy
 * lands in `dist/server/src/assets`. The bundled `main.js` runs from `dist`
 * in dev and in the built image alike, so this one path serves both.
 */
export const assetPath = (file: string): string =>
  join(__dirname, "server", "src", "assets", file);
