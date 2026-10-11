import { opT, type TranslationKey } from "~/locales";
import { Library, Lock, PencilLine } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { isLookupKind, lookupsService } from "../api";
import {
  LookupFormModal,
  type TLookupFormVars,
} from "../form/lookup-form-modal";
import type { LookupKind } from "../kinds";
import { LookupsList } from "../list/lookups-list";
import { createLookupPickerField } from "../view/lookup-picker-field";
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

/** How many options one picker page holds — enough to scroll, small enough to be quick. */
const PICKER_LIMIT = 50;

/**
 * One picker op per catalogue.
 *
 * Each is a normal query op whose `component` is the control itself, so a form
 * mounts it with `<OpsComponent … field={…} />` and never fetches lookups
 * itself. They are separate ops rather than one parameterised op because a
 * single form shows several catalogues at once and each needs its own query
 * state (its own search text, its own page).
 */
function pickerOp(
  kind: LookupKind,
  options: {
    valueKey?: "value" | "id";
    allowCreate?: boolean;
  } = {},
) {
  return {
    kind: "query" as const,
    initialParams: { page: 1, limit: PICKER_LIMIT },
    queryKey: lookupKeys.picker(kind),
    invalidateKey: lookupKeys.lists(kind),
    fetch: (params: Record<string, unknown>) =>
      fetchPickerPage(kind, params),
    component: createLookupPickerField({ kind, ...options }),
    auto: false,
  };
}

/**
 * One page of a catalogue.
 *
 * Provinces are the exception: they are scoped to a country, and the form above
 * them holds the country's *name* (that is what the tax authority wants on the
 * invoice), not its id. So the name is resolved to an id here, in the op, rather
 * than making the control fetch twice or having it reach into a sibling op.
 */
async function fetchPickerPage(
  kind: LookupKind,
  params: Record<string, unknown>,
) {
  const query = {
    page: Number(params.page ?? 1),
    limit: Number(params.limit ?? PICKER_LIMIT),
    search: typeof params.search === "string" && params.search
      ? params.search
      : undefined,
  };

  if (kind !== "provinces") return lookupsService(kind).list(query);

  let countryId =
    typeof params.countryId === "string" ? params.countryId : undefined;

  if (!countryId && typeof params.country === "string" && params.country) {
    const match = await lookupsService("countries").list({
      page: 1,
      limit: 1,
      search: params.country,
    });
    countryId = match.data?.[0]?.id;
    // An unknown country name must not fall back to every province there is.
    if (!countryId) {
      return { data: [], total: 0, page: 1, limit: query.limit, lastPage: 1, hasNextPage: false };
    }
  }

  return lookupsService("provinces").list({ ...query, countryId });
}

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 50),
  search: typeof params.search === "string" ? params.search : undefined,
  deleted: params.deleted === true || undefined,
});

export const lookupsOpsCore = {
  pickHsCode: pickerOp("hs-codes"),
  pickTaxRate: pickerOp("rates", { allowCreate: true }),
  pickItemNo: pickerOp("item-nos"),
  pickSro: pickerOp("sros"),
  pickUom: pickerOp("uoms"),
  pickSaleType: pickerOp("sale-types"),
  /** Stores the country's name — what invoices and the FBR payload carry. */
  pickCountry: pickerOp("countries"),
  /** Stores the country's id — for a province's parent. */
  pickCountryId: pickerOp("countries", { valueKey: "id" }),
  /**
   * Narrowed by a `country` (a name) or `countryId` param, which the host sets —
   * see `CompanyGeoFields`. Without one it lists every province there is.
   */
  pickProvince: pickerOp("provinces"),
  listLookups: {
    kind: "query" as const,
    initialParams: { kind: "hs-codes", page: 1, limit: 50 },
    queryKey: lookupKeys.list,
    invalidateKey: lookupKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      lookupsService(resolveKind(params)).list(listQuery(params)),
    /** Of the catalogue the page's tab is on. */
    stats: {
      fetch: (params: Record<string, unknown>) =>
        lookupsService(resolveKind(params)).getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.values", icon: Library },
        { key: "system", label: "listStats.system", icon: Lock },
        { key: "custom", label: "listStats.custom", icon: PencilLine },
      ],
    },
    component: LookupsList,
    auto: false,
  },
  /**
   * Picked in two different roles: on the lookups page it is the create form,
   * and everywhere else `taxLookupPickerOps` picks it purely so a catalogue
   * picker can add the value someone just typed.
   */
  createLookup: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const body = vars as TLookupFormVars;
      const kind = isLookupKind(body.kind) ? body.kind : "hs-codes";
      // A province is the one catalogue whose rows carry a link.
      if (kind === "provinces") {
        return lookupsService(kind).create({
          value: body.value,
          countryId: body.countryId,
        } as never);
      }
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
    component: LookupFormModal,
    auto: true,
    onSuccess,
  },
  /**
   * Every catalogue row is editable. The payload carries the row so the form can
   * be prefilled, and the PATCH sends only the columns the catalogue actually
   * has — sending a sale type's serial numbers to the UoM endpoint would be
   * rejected by its schema.
   */
  updateLookup: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const body = vars as TLookupFormVars & { id: string };
      const kind = isLookupKind(body.kind) ? body.kind : "hs-codes";
      const service = lookupsService(kind);

      if (kind === "provinces") {
        return service.update(body.id, {
          value: body.value,
          countryId: body.countryId,
        } as never);
      }
      if (kind === "sale-types") {
        return service.update(body.id, {
          value: body.value,
          registeredSerialNo: body.registeredSerialNo ?? null,
          unregisteredSerialNo: body.unregisteredSerialNo ?? null,
          rule: (body.rule ?? null) as never,
        });
      }
      return service.update(body.id, { value: body.value });
    },
    component: LookupFormModal,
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
