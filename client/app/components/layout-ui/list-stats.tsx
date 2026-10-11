import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { resolveOpInvalidateKey, useOp, type OpsStore } from "~/ops";
import { StatCard } from "./card";
import { StatSkeleton } from "./skeleton";

/** Row width per card count — written out so Tailwind sees every class. */
const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6",
};

/** Params that pick a page of rows, not which rows match — a count ignores them. */
const PAGING_KEYS = new Set(["page", "limit", "sortBy", "sortOrder", "sortFields"]);

export type ListStatsProps = {
  store: OpsStore;
  /** The list query op whose `stats` this row shows (e.g. `"listBusinesses"`). */
  name: string;
  className?: string;
};

/**
 * A list page's stat row: total, active, … for the list op `name`.
 *
 * The figures come from the op's own `stats` config and are fetched with the
 * list's live params, so they always describe the rows the current filters
 * match — across every page, not just the one on screen. The query sits under
 * the list's invalidate key, so whatever refreshes the list refreshes these.
 *
 * Renders nothing for an op without `stats`, or one the user may not read.
 *
 * @example
 * <OpsProvider store={businessesListOps}>
 *   {({ components }) => (
 *     <>
 *       <ListStats store={businessesListOps} name="listBusinesses" />
 *       {components.listBusinesses}
 *     </>
 *   )}
 * </OpsProvider>
 */
export function ListStats({ store, name, className }: ListStatsProps) {
  const { t } = useI18n();
  const op = useOp(store, name);
  const def = store.config.ops[name];
  const stats = def?.kind === "query" ? def.stats : undefined;
  const params = op.kind === "query" ? op.params : undefined;

  const filters = useMemo(() => {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(params ?? {})) {
      if (!PAGING_KEYS.has(key)) out[key] = value;
    }
    return out;
  }, [params]);

  const enabled = Boolean(stats) && op.allowed;
  const query = useQuery({
    queryKey: [
      ...(def?.kind === "query"
        ? resolveOpInvalidateKey(store.id, name, def)
        : [store.id, name]),
      "stats",
      filters,
    ],
    queryFn: () => stats!.fetch(filters),
    enabled,
    // Keep the last figures up while a filter change loads the next ones.
    placeholderData: keepPreviousData,
  });

  if (!stats || !enabled) return null;

  const layout = cn(
    "mb-6 grid gap-4",
    COLUMNS[stats.cards.length] ?? COLUMNS[4],
    className,
  );

  if (query.isPending) {
    return <StatSkeleton count={stats.cards.length} className={layout} />;
  }
  // Figures are an extra — if they fail, the list below still stands alone.
  if (!query.data) return null;

  return (
    <div className={layout}>
      {stats.cards.map((card) => {
        const value = Number(query.data[card.key] ?? 0);
        return (
          <StatCard
            key={card.key}
            // The plain card, minus its white surface: it sits on the page.
            variant="plain"
            className="bg-transparent shadow-none ring-border"
            icon={card.icon}
            tone="neutral"
            label={t(card.label)}
            value={card.format ? card.format(value) : value.toLocaleString()}
          />
        );
      })}
    </div>
  );
}
