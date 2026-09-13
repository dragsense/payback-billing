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
  const attached = getFieldMeta(schema) ?? getFieldMeta(unwrap(schema));
  const inner = unwrap(schema);
  const typeName = inner._def?.typeName as string | undefined;

  if (attached) {
    // A labelled enum select without explicit options still lists the enum.
    if (attached.type === "select" && !attached.options) {
      const options = enumOptions(inner);
      if (options) return { ...attached, options };
    }
    return attached;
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
    if (
      remaining > 0 &&
      !getFieldMeta(zodField) &&
      !getFieldMeta(unwrap(zodField)) &&
      isObjectSchema(zodField)
    ) {
      return collectFormFields(unwrap(zodField), remaining - 1, name, branch);
    }
    return [{ name, schema: zodField, meta }];
  });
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
    const meta = getFieldMeta(zodField) ?? getFieldMeta(unwrap(zodField));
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
