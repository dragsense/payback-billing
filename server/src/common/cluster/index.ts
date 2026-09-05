/**
 * Node.js process cluster runner (primary forks workers).
 *
 * ```txt
 * cluster/
 *   cluster.runner.ts   startCluster()
 * ```
 *
 * Wired from `main.ts` via `getClusterConfig()` (`CLUSTER_ENABLED`, `CLUSTER_WORKERS`).
 */
export { startCluster } from "./cluster.runner";
