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
import { LookupsPage } from "../list/lookups-page";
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

export const lookupsOpsCore = {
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
      });
    },
    component: LookupsPage,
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
} satisfies Record<string, OpConfig>;
