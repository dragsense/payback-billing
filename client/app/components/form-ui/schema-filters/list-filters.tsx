import { useMemo, type ReactNode } from "react";
import { getFilterFormFields } from "@payback-billing/contracts";
import type { z } from "zod";
import { Button } from "~/components/ui/button";
import { TrashToggle } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import type { FieldConfigMap } from "~/lib/form";
import { cn } from "~/lib/utils";
import { SchemaFilters } from "./schema-filters";

/**
 * One filter bar for every list: the list-query schema's own filter fields,
 * plus the deleted-rows toggle, wired straight to an ops query op's params.
 *
 * Each list passes its `listQuerySchema` — the controls come from that
 * schema's `field()` meta, so adding a filter is a schema change rather than a
 * UI change. Values are normalized on the way out (Dates → ISO strings, a
 * range → the `from,to` pair the server's `between` filter reads).
 */
export function ListFilters<TSchema extends z.ZodTypeAny>({
  schema,
  params,
  setParams,
  names,
  groups,
  fieldConfig,
  showTrashToggle = true,
  className,
  children,
}: {
  /**
   * Fields rendered side by side in one double-width cell (e.g. a min/max
   * pair), placed where the group's first field would appear.
   */
  groups?: string[][];
  schema: TSchema;
  /** Query op params (`params` from the op component props). */
  params: Record<string, unknown>;
  setParams: (patch: Record<string, unknown>) => void;
  /** Subset / order of filter fields; defaults to every filterable field. */
  names?: string[];
  fieldConfig?: FieldConfigMap<z.infer<TSchema> & Record<string, unknown>>;
  showTrashToggle?: boolean;
  className?: string;
  /** Extra controls (export buttons, view switches) after the filters. */
  children?: ReactNode;
}) {
  const { t } = useI18n();

  /**
   * Every key this bar owns. Each change clears all of them before applying
   * what is still set, so clearing one filter actually drops it from params
   * (ops `setParams` merges, and `undefined` deletes the key).
   */
  const { ownedKeys, switchKeys } = useMemo(() => {
    const fields = getFilterFormFields(schema, names?.length ? { names } : undefined);
    return {
      ownedKeys: fields.map((field) => field.name),
      // Toggles go last in every bar, after the inputs — see `switchesLast`.
      switchKeys: new Set(
        fields
          .filter((field) => field.meta.type === "switch")
          .map((field) => field.name),
      ),
    };
  }, [schema, names]);

  return (
    <div className={cn("mb-4 flex flex-wrap items-end gap-3", className)}>
      <SchemaFilters
        schema={schema}
        values={params as Partial<z.infer<TSchema>>}
        names={names}
        fieldConfig={fieldConfig}
        className="w-full min-w-0 flex-1 basis-full"
        onChange={(filters) => {
          const patch: Record<string, unknown> = {};
          for (const key of ownedKeys) patch[key] = undefined;
          setParams({
            ...patch,
            ...normalizeFilters(filters as Record<string, unknown>),
            page: 1,
          });
        }}
      >
        {({ fields, hasActiveFilters, clearFilters }) => (
          // Equal-width columns that fill the row and wrap as the bar narrows.
          <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] items-end gap-3">
            {groupFields(switchesLast(fields, switchKeys), groups)}
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full"
                onClick={clearFilters}
              >
                {t("common.filters.clear")}
              </Button>
            ) : null}
          </div>
        )}
      </SchemaFilters>

      {children || showTrashToggle ? (
        <div className="ml-auto flex items-end gap-2">
          {children}
          {showTrashToggle ? (
            <TrashToggle params={params} setParams={setParams} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The same fields with the switches moved to the end, each kind keeping its
 * own order. Done here so every list lays its bar out the same way — inputs
 * first, toggles on the right — whatever order its schema declares them in.
 */
function switchesLast(
  fields: Record<string, ReactNode>,
  switchKeys: Set<string>,
): Record<string, ReactNode> {
  const entries = Object.entries(fields);
  return Object.fromEntries([
    ...entries.filter(([name]) => !switchKeys.has(name)),
    ...entries.filter(([name]) => switchKeys.has(name)),
  ]);
}

/** Field nodes in order, with each group collapsed into one two-column cell. */
function groupFields(
  fields: Record<string, ReactNode>,
  groups: string[][] | undefined,
): ReactNode[] {
  const grouped = new Map<string, string[]>();
  for (const group of groups ?? []) {
    const present = group.filter((name) => name in fields);
    for (const name of present) grouped.set(name, present);
  }

  const out: ReactNode[] = [];
  const done = new Set<string>();
  for (const [name, node] of Object.entries(fields)) {
    if (done.has(name)) continue;
    const group = grouped.get(name);
    if (!group || group.length < 2) {
      out.push(node);
      continue;
    }
    for (const member of group) done.add(member);
    out.push(
      <div
        key={`group-${group.join("-")}`}
        className="grid grid-cols-2 items-end gap-3 sm:col-span-2"
      >
        {group.map((member) => fields[member])}
      </div>,
    );
  }
  return out;
}

function normalizeFilters(
  filters: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(filters)) {
    // Toggle filters read as "only these" — off means no filter at all, and
    // sending `false` would be coerced back to `true` by the query schemas.
    if (value === false) continue;
    if (value instanceof Date) {
      out[key] = value.toISOString();
      continue;
    }
    if (Array.isArray(value)) {
      const parts = value
        .map((item) => (item instanceof Date ? item.toISOString() : item))
        .filter((item) => item !== null && item !== undefined && item !== "");
      if (parts.length) out[key] = parts;
      continue;
    }
    out[key] = value;
  }
  return out;
}
