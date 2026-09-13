import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { isLookupKind, lookupsService } from "../api";
import { CreateLookupModal } from "../form/create-lookup-modal";
import type { LookupKind } from "../kinds";
import { LookupsList } from "../list/lookups-list";
import { lookupKeys } from "../query-keys";

const onSuccess = (_r: unknown, vars: unknown, ops: OpsBag) => {
  const body = vars as { kind?: unknown };
  const list = ops.listLookups;
  if (list?.kind === "query" && isLookupKind(body.kind)) {
    list.setParams({ kind: body.kind, page: 1 });
  }
  refetchOp(ops, "listLookups");
  invalidateQueriesKey(lookupKeys.lists());
};

function resolveKind(params: Record<string, unknown>): LookupKind {
  return isLookupKind(params.kind) ? params.kind : "hs-codes";
}

/** Catalogs behind the invoice-tax selects, keyed by the field they fill. */
const TAX_LOOKUP_KINDS = {
  saleType: "sale-types",
  uoM: "uoms",
  hsCode: "hs-codes",
  sroNo: "sros",
  itemNo: "item-nos",
} as const satisfies Record<string, LookupKind>;

export type TTaxLookups = Record<keyof typeof TAX_LOOKUP_KINDS, string[]>;

export const lookupsOpsCore = {
  /**
   * Values for every invoice-tax select (sale type, UoM, HS code, SRO, item
   * no.) in one read — data only. Plan and billing forms pick this rather
   * than calling the lookups API themselves.
   */
  getTaxLookups: {
    kind: "query" as const,
    initialParams: {},
    queryKey: () => [...lookupKeys.all, "tax"] as const,
    invalidateKey: lookupKeys.all,
    fetch: async (): Promise<TTaxLookups> => {
      const entries = await Promise.all(
        Object.entries(TAX_LOOKUP_KINDS).map(async ([field, kind]) => {
          const page = await lookupsService(kind).list({ page: 1, limit: 200 });
          return [field, (page.data ?? []).map((v) => v.value)] as const;
        }),
      );
      return Object.fromEntries(entries) as TTaxLookups;
    },
    auto: false,
  },
  listLookups: {
    kind: "query" as const,
    initialParams: { kind: "hs-codes", page: 1, limit: 50 },
    queryKey: lookupKeys.list,
    invalidateKey: lookupKeys.lists(),
    fetch: (params: Record<string, unknown>) => {
      const kind = resolveKind(params);
      return lookupsService(kind).list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 50),
        search:
          typeof params.search === "string" ? params.search : undefined,
        deleted: params.deleted === true || undefined,
      });
    },
    component: LookupsList,
    auto: false,
  },
  createLookup: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const body = vars as {
        kind: LookupKind;
        value: string;
        registeredSerialNo?: string | null;
        unregisteredSerialNo?: string | null;
        rule?: string | null;
      };
      const kind = isLookupKind(body.kind) ? body.kind : "hs-codes";
      if (kind === "sale-types") {
        return lookupsService(kind).create({
          value: body.value,
          registeredSerialNo: body.registeredSerialNo ?? null,
          unregisteredSerialNo: body.unregisteredSerialNo ?? null,
          rule: (body.rule ?? null) as never,
        });
      }
      return lookupsService(kind).create({ value: body.value });
    },
    component: CreateLookupModal,
    auto: true,
    onSuccess,
  },
  deleteLookup: {
    kind: "mutation" as const,
    confirm: {
      title: () => opT("lookups.deleteConfirm.title"),
      description: () => opT("lookups.deleteConfirm.description"),
      confirmLabel: () => opT("lookups.deleteConfirm.confirmLabel"),
      tone: "destructive" as const,
    },
    mutate: (vars: unknown) => {
      const body = vars as { id: string; kind: LookupKind };
      const kind = isLookupKind(body.kind) ? body.kind : "hs-codes";
      return lookupsService(kind).remove(body.id);
    },
    onSuccess,
  },
  restoreLookup: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const body = vars as { id: string; kind: LookupKind };
      const kind = isLookupKind(body.kind) ? body.kind : "hs-codes";
      return lookupsService(kind).restore(body.id);
    },
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
