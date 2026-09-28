import type { LookupKind } from "./kinds";

export const lookupKeys = {
  all: ["lookups"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...lookupKeys.all, "list", params] as const,
  /** One picker's options — keyed by catalogue so pickers never share a cache. */
  picker: (kind: LookupKind) =>
    (params: Record<string, unknown> = {}) =>
      [...lookupKeys.all, "picker", kind, params] as const,
  lists: (kind?: LookupKind) =>
    kind
      ? ([...lookupKeys.all, "list", { kind }] as const)
      : ([...lookupKeys.all, "list"] as const),
};
