import type { LookupKind } from "./kinds";

export const lookupKeys = {
  all: ["lookups"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...lookupKeys.all, "list", params] as const,
  lists: (kind?: LookupKind) =>
    kind
      ? ([...lookupKeys.all, "list", { kind }] as const)
      : ([...lookupKeys.all, "list"] as const),
};
