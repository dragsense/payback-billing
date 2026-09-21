import type { OpConfig, OpsBag } from "./create-ops";
import { queryClient } from "~/lib/query";

type OpSuccess = (result: unknown, vars: unknown, ops: OpsBag) => void;

/** Shallow merge — pack patch wins over catalog defaults. */
export function patchOp<T extends OpConfig>(
  base: T,
  patch: Partial<OpConfig>,
): T {
  return { ...base, ...patch } as T;
}

type PickMap<T extends Record<string, OpConfig>> = {
  [K in keyof T]?: true | Partial<OpConfig>;
};

/**
 * Pick ops from a feature catalog into a pack.
 *
 * @example Array (as-is)
 * pickOps(taskOpsCore, ["createTask", "viewTask"])
 *
 * @example Object with patches (+ composeSuccess so core refresh is kept)
 * pickOps(taskOpsCore, {
 *   createTask: {
 *     onSuccess: composeSuccess(
 *       taskOpsCore.createTask.onSuccess,
 *       (_r, _v, ops) => refetchOp(ops, "listUsers"),
 *     ),
 *   },
 *   viewTask: true,
 * })
 */
export function pickOps<T extends Record<string, OpConfig>>(
  catalog: T,
  selection: readonly (keyof T & string)[] | PickMap<T>,
): Record<string, OpConfig> {
  const result: Record<string, OpConfig> = {};

  if (Array.isArray(selection)) {
    for (const key of selection) {
      const base = catalog[key];
      if (base) result[key] = base;
    }
    return result;
  }

  const map = selection as PickMap<T>;
  for (const key of Object.keys(map) as (keyof T & string)[]) {
    const entry = map[key];
    if (entry === undefined) continue;
    const base = catalog[key];
    if (!base) continue;
    result[key] = entry === true ? base : patchOp(base, entry);
  }

  return result;
}

/** Refetch a sibling query op if present — no-op otherwise. */
export function refetchOp(ops: OpsBag, name: string): void {
  const op = ops[name];
  if (op?.kind === "query") void op.refetch();
}

/**
 * Invalidate all queries under a domain prefix — works across page packs.
 * Active queries refetch automatically.
 */
export function invalidateQueriesKey(key: readonly unknown[]): void {
  void queryClient.invalidateQueries({ queryKey: key });
}

/** Invalidate a domain prefix (alias for packs that name the intent “refresh”). */
export function refreshDomain(
  key: readonly unknown[],
  _ops?: OpsBag,
  _opName?: string,
): void {
  invalidateQueriesKey(key);
}

/**
 * Run several onSuccess handlers in order (skip undefined).
 * Use when a pack patch must keep core refresh **and** add host refresh.
 *
 * Replace entirely (no compose) when the pack should drop core behavior.
 */
export function composeSuccess(
  ...fns: Array<OpSuccess | undefined>
): OpSuccess {
  return (result, vars, ops) => {
    for (const fn of fns) {
      fn?.(result, vars, ops);
    }
  };
}

type OpsMap = Record<string, OpConfig>;

/**
 * Merge op maps into one pack, rejecting duplicate registrations.
 *
 * Spreading maps (`{ ...a, ...b }`) lets a later map silently replace an op an
 * earlier one already registered — with bundles that is a real hazard, because
 * the two sources are written far apart. This keeps the same last-wins result
 * so ordering stays predictable, but tells you when it happened:
 *
 * - the **same** config object registered twice (two bundles both carrying
 *   `uploadFile`, say) is the normal case and passes silently;
 * - two **different** configs under one name is a conflict — it throws in dev
 *   so it surfaces on first render, and warns in production rather than
 *   breaking the page.
 *
 * Pass a deliberate override through `pickOps` on the *last* map and it still
 * conflicts by design; patch the bundle's op instead, or drop the duplicate.
 */
export function mergeOps(
  ...maps: Array<OpsMap | null | undefined>
): OpsMap {
  const result: OpsMap = {};
  const conflicts: string[] = [];

  for (const map of maps) {
    if (!map) continue;
    for (const [name, op] of Object.entries(map)) {
      const existing = result[name];
      // Same op registered by two bundles — expected, nothing is lost.
      if (existing && existing !== op) conflicts.push(name);
      result[name] = op;
    }
  }

  if (conflicts.length > 0) {
    const message =
      `Duplicate ops: ${[...new Set(conflicts)].join(", ")}. ` +
      `Each op may be registered once per pack — the last one wins. ` +
      `Drop the extra pick, or patch the bundle's op instead of re-adding it.`;
    if (import.meta.env?.DEV) throw new Error(message);
    console.warn(`[ops] ${message}`);
  }

  return result;
}
