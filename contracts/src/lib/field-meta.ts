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
  if (attached) return attached;

  const inner = unwrap(schema);
  const typeName = inner._def?.typeName as string | undefined;

  if (typeName === "ZodBoolean") {
    return { type: "switch", required: !schema.isOptional() };
  }
  if (typeName === "ZodNumber") {
    return { type: "number", required: !schema.isOptional() };
  }
  if (typeName === "ZodEnum" || typeName === "ZodNativeEnum") {
    const values =
      typeName === "ZodEnum"
        ? ((inner._def.values as string[]) ?? [])
        : Object.values(inner._def.values as Record<string, string>).filter(
            (v) => typeof v === "string",
          );
    return {
      type: "select",
      required: !schema.isOptional(),
      options: values.map((value) => ({ label: value, value })),
    };
  }

  return { type: "text", required: !schema.isOptional() };
}

/** Nested `field()` groups can label a whole section; leaves keep dot-paths. */
const MAX_NESTED_DEPTH = 3;

export type TGetFormFieldsOptions = {
  /**
   * Walk nested object fields and emit dot-path leaves
   * (`time.dateFormat`) instead of one entry for the object itself.
   * Off by default — flat forms and filter bars are unaffected.
   */
  nested?: boolean;
};

/** Build form field configs from a Zod object schema for auto-rendered forms. */
export function getFormFields(
  schema: z.ZodTypeAny,
  options?: TGetFormFieldsOptions,
): IFormFieldConfig[] {
  return collectFormFields(schema, options?.nested === true, "", 0);
}

function collectFormFields(
  schema: z.ZodTypeAny,
  nested: boolean,
  prefix: string,
  depth: number,
): IFormFieldConfig[] {
  const shape = unwrapObject(schema).shape;
  const entries = Object.entries(shape).map(([key, fieldSchema]) => {
    const zodField = fieldSchema as z.ZodTypeAny;
    const name = prefix ? `${prefix}.${key}` : key;
    const meta = { label: key, ...inferMeta(zodField) };
    return { key, name, zodField, meta };
  });

  entries.sort((a, b) => (a.meta.order ?? 999) - (b.meta.order ?? 999));

  return entries.flatMap(({ name, zodField, meta }) => {
    if (
      nested &&
      depth < MAX_NESTED_DEPTH &&
      !getFieldMeta(zodField) &&
      !getFieldMeta(unwrap(zodField)) &&
      isObjectSchema(zodField)
    ) {
      return collectFormFields(unwrap(zodField), nested, name, depth + 1);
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
