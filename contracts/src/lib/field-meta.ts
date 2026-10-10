import type { z } from "zod";
import type {
  IFieldMeta,
  IFormFieldConfig,
  TListFilterSpec,
  TQueryFilterKind,
} from "./field-meta.types.js";
import { LIST_QUERY_INTERNAL_KEYS } from "./list-query.constants.js";

const fieldMetaStore = new WeakMap<z.ZodTypeAny, IFieldMeta>();

/** Attach UI metadata to a Zod field (form generation source of truth). */
export function field<T extends z.ZodTypeAny>(
  schema: T,
  meta: IFieldMeta,
): T {
  fieldMetaStore.set(schema, {
    required: !schema.isOptional(),
    ...meta,
  });
  return schema;
}

export function getFieldMeta(schema: z.ZodTypeAny): IFieldMeta | undefined {
  return fieldMetaStore.get(schema);
}

/**
 * The meta `field()` attached, at whichever wrapper level it sits. `.partial()`
 * wraps the tagged schema in an optional, and the tag itself may be on a
 * `.preprocess()` or `.default()` — so every level is checked on the way down.
 */
function findFieldMeta(schema: z.ZodTypeAny): IFieldMeta | undefined {
  let current: z.ZodTypeAny = schema;
  for (;;) {
    const meta = getFieldMeta(current);
    if (meta) return meta;
    const typeName = current._def?.typeName;
    if (
      typeName === "ZodOptional" ||
      typeName === "ZodNullable" ||
      typeName === "ZodDefault"
    ) {
      current = (current as z.ZodOptional<z.ZodTypeAny>)._def.innerType;
    } else if (typeName === "ZodEffects") {
      current = (current as z.ZodEffects<z.ZodTypeAny>)._def.schema;
    } else {
      return undefined;
    }
  }
}

/**
 * Peel optional/nullable/default wrappers, plus `.preprocess()` /
 * `.transform()` effects — a coerced enum is still a select, not a text box.
 */
function unwrap(schema: z.ZodTypeAny): z.ZodTypeAny {
  let current: z.ZodTypeAny = schema;
  for (;;) {
    const typeName = current._def?.typeName;
    if (
      typeName === "ZodOptional" ||
      typeName === "ZodNullable" ||
      typeName === "ZodDefault"
    ) {
      current = (current as z.ZodOptional<z.ZodTypeAny>)._def.innerType;
      continue;
    }
    if (typeName === "ZodEffects") {
      current = (current as z.ZodEffects<z.ZodTypeAny>)._def.schema;
      continue;
    }
    return current;
  }
}

/** Peel `.refine()` / `.superRefine()` wrappers so forms still read `.shape`. */
function unwrapObject(schema: z.ZodTypeAny): z.ZodObject<z.ZodRawShape> {
  let current: z.ZodTypeAny = schema;
  while (current._def?.typeName === "ZodEffects") {
    current = (current as z.ZodEffects<z.ZodTypeAny>)._def.schema;
  }
  return current as z.ZodObject<z.ZodRawShape>;
}

function inferMeta(schema: z.ZodTypeAny): IFieldMeta {
  const attached = findFieldMeta(schema);
  const inner = unwrap(schema);
  const typeName = inner._def?.typeName as string | undefined;

  if (attached) {
    // A labelled enum select/multi-select without explicit options still lists
    // the enum. For a multi-select the enum is on the array's element.
    if (
      (attached.type === "select" || attached.type === "multiSelect") &&
      !attached.options
    ) {
      const source =
        inner._def?.typeName === "ZodArray"
          ? unwrap((inner as z.ZodArray<z.ZodTypeAny>)._def.type)
          : inner;
      const options = enumOptions(source);
      if (options) return { ...attached, options };
    }
    return attached;
  }

  if (typeName === "ZodArray") {
    const element = unwrap((inner as z.ZodArray<z.ZodTypeAny>)._def.type);
    const options = enumOptions(element);
    if (options) return { type: "multiSelect", options };
  }

  if (typeName === "ZodBoolean") {
    return { type: "switch", required: !schema.isOptional() };
  }
  if (typeName === "ZodNumber") {
    return { type: "number", required: !schema.isOptional() };
  }
  const options = enumOptions(inner);
  if (options) {
    return { type: "select", required: !schema.isOptional(), options };
  }

  return { type: "text", required: !schema.isOptional() };
}

/** `{ label, value }` per member of a `z.enum` / `z.nativeEnum`; else `undefined`. */
function enumOptions(
  inner: z.ZodTypeAny,
): { label: string; value: string }[] | undefined {
  const typeName = inner._def?.typeName as string | undefined;
  if (typeName !== "ZodEnum" && typeName !== "ZodNativeEnum") return undefined;
  const values =
    typeName === "ZodEnum"
      ? ((inner._def.values as string[]) ?? [])
      : Object.values(inner._def.values as Record<string, string>).filter(
          (v) => typeof v === "string",
        );
  return values.map((value) => ({ label: value, value }));
}

/** Nested `field()` groups can label a whole section; leaves keep dot-paths. */
export type TGetFormFieldsOptions = {
  /**
   * How many levels of nested objects to walk, emitting dot-path leaves
   * (`time.dateFormat`) instead of one entry for the object itself.
   *
   * `0` (the default) is a flat form: nested objects stay single entries, so
   * filter bars and flat forms are unaffected. Each form declares what its
   * own schema needs — `createBusinessSchema` nests `user` and
   * `companyInformation` one level down, so its form passes `1`.
   */
  depth?: number;
};

/** Build form field configs from a Zod object schema for auto-rendered forms. */
export function getFormFields(
  schema: z.ZodTypeAny,
  options?: TGetFormFieldsOptions,
): IFormFieldConfig[] {
  const depth = Math.max(0, Math.trunc(options?.depth ?? 0));
  return collectFormFields(schema, depth, "", new Set());
}

/**
 * @param remaining levels still allowed below this one; `0` stops the walk.
 * @param seen object schemas already open on this branch. A schema that
 *   refers back to an ancestor (business -> user -> business) would otherwise
 *   recurse until `remaining` ran out and emit a silently truncated form.
 *   Throwing surfaces the bad schema instead.
 */
function collectFormFields(
  schema: z.ZodTypeAny,
  remaining: number,
  prefix: string,
  seen: Set<z.ZodTypeAny>,
): IFormFieldConfig[] {
  const objectSchema = unwrapObject(schema);

  if (seen.has(objectSchema)) {
    throw new Error(
      `Circular schema reference at "${prefix || "<root>"}" — a nested object refers back to one of its own ancestors.`,
    );
  }

  const shape = objectSchema.shape;
  const entries = Object.entries(shape).map(([key, fieldSchema]) => {
    const zodField = fieldSchema as z.ZodTypeAny;
    const name = prefix ? `${prefix}.${key}` : key;
    const meta = { label: key, ...inferMeta(zodField) };
    return { key, name, zodField, meta };
  });

  entries.sort((a, b) => (a.meta.order ?? 999) - (b.meta.order ?? 999));

  const branch = new Set(seen).add(objectSchema);

  return entries.flatMap(({ name, zodField, meta }) => {
    const labelled =
      Boolean(findFieldMeta(zodField));

    if (remaining > 0 && !labelled) {
      if (isObjectSchema(zodField)) {
        return collectFormFields(unwrap(zodField), remaining - 1, name, branch);
      }

      const branches = unionBranches(zodField);
      if (branches) {
        return collectUnionFields(branches, remaining - 1, name, branch);
      }
    }

    return [{ name, schema: zodField, meta }];
  });
}

/**
 * The object branches of a union, or `null` if this is not one.
 *
 * A discriminated union is how an "either/or" group is modelled — an owner that
 * is either an existing user id or a new user's details. Without this the whole
 * group collapsed into one unusable leaf field and every input inside it went
 * missing from the form.
 */
function unionBranches(schema: z.ZodTypeAny): z.ZodTypeAny[] | null {
  const inner = unwrap(schema);
  const typeName = inner._def?.typeName as string | undefined;
  if (typeName !== "ZodDiscriminatedUnion" && typeName !== "ZodUnion") {
    return null;
  }

  const raw = (inner._def as { options?: unknown }).options;
  const options = Array.isArray(raw)
    ? raw
    : raw instanceof Map
      ? [...raw.values()]
      : [];
  const objects = (options as z.ZodTypeAny[]).filter((option) =>
    isObjectSchema(option),
  );
  return objects.length > 0 ? objects : null;
}

/**
 * Every branch's fields, flattened into one list under the union's own path, so
 * a form can render whichever branch is active. The caller decides what to show;
 * this only makes the inputs reachable by name.
 *
 * Two things are dropped: the discriminant itself (a `ZodLiteral` — it is state,
 * not an input the user types), and any name a previous branch already claimed,
 * so a field common to several branches is emitted once.
 */
function collectUnionFields(
  branches: z.ZodTypeAny[],
  remaining: number,
  prefix: string,
  seen: Set<z.ZodTypeAny>,
): IFormFieldConfig[] {
  const claimed = new Set<string>();
  const out: IFormFieldConfig[] = [];

  for (const option of branches) {
    for (const config of collectFormFields(
      unwrap(option),
      remaining,
      prefix,
      seen,
    )) {
      if (claimed.has(config.name)) continue;
      if (unwrap(config.schema)._def?.typeName === "ZodLiteral") continue;
      claimed.add(config.name);
      out.push(config);
    }
  }

  return out;
}

function isObjectSchema(schema: z.ZodTypeAny): boolean {
  const inner = unwrapObject(unwrap(schema));
  return inner?._def?.typeName === "ZodObject";
}

/**
 * Fields meant for list filter bars: skips pagination/join/sort internals
 * and `type: "hidden"` meta (unless `includeHidden`).
 */
export function getFilterFormFields(
  schema: z.ZodTypeAny,
  options?: { includeHidden?: boolean; names?: string[] },
): IFormFieldConfig[] {
  const internal = new Set<string>(LIST_QUERY_INTERNAL_KEYS);
  let fields = getFormFields(schema).filter((f) => !internal.has(f.name));
  if (!options?.includeHidden) {
    fields = fields.filter((f) => f.meta.type !== "hidden");
  }
  if (options?.names?.length) {
    const allow = new Set(options.names);
    fields = fields.filter((f) => allow.has(f.name));
  }
  return fields;
}

/**
 * Build server `EntityQueryConfig.filters` from list-query Zod schema.
 * Only keys with `field({ filter: "eq" | "in" | … })` are included.
 */
export function filtersFromListSchema(
  schema: z.ZodObject<z.ZodRawShape>,
): Record<string, TListFilterSpec> {
  const internal = new Set<string>(LIST_QUERY_INTERNAL_KEYS);
  const out: Record<string, TListFilterSpec> = {};

  for (const [name, fieldSchema] of Object.entries(schema.shape)) {
    if (internal.has(name)) continue;
    const zodField = fieldSchema as z.ZodTypeAny;
    const meta = findFieldMeta(zodField);
    if (!meta?.filter) continue;

    const kind = meta.filter as TQueryFilterKind;
    out[name] = {
      type: kind,
      column: meta.filterColumn ?? name,
    };
  }

  return out;
}

export type {
  IFieldMeta,
  IFieldOption,
  IFormFieldConfig,
  TFieldUiType,
  TListFilterSpec,
  TQueryFilterKind,
} from "./field-meta.types.js";
