import {
  EPermissionAction,
  EResource,
  type TCreateClientData,
  type TUpdateClientData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { opT } from "~/locales";
import { clientsService } from "../api";
import { clientKeys } from "../query-keys";
import { CreateClientModal } from "../form/create-client-modal";
import { EditClientCompanyModal } from "../form/edit-client-modal";
import { ClientList } from "../list/client-list";
import { ClientDetail } from "../view/client-detail";

/**
 * Every op client owns — list page and detail page alike. Pages pick what
 * they need (`list.ts`, `detail.ts`). Core defines ops; it never picks another
 * module's. Cross-module composition (subscriptions, company information)
 * happens in `detail.ts`.
 */
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listClients");
  invalidateQueriesKey(clientKeys.lists());
};

const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getClient");
  refetchOp(ops, "getClientCompanies");
  invalidateQueriesKey(clientKeys.all);
};

export const clientOpsCore = {
  listClients: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: clientKeys.list,
    invalidateKey: clientKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      clientsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search:
          typeof params.search === "string" ? params.search : undefined,
        deleted: params.deleted === true || undefined,
        _relations: ["user"],
      }),
    component: ClientList,
    auto: false,
  },
  createClient: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) => clientsService.create(body as TCreateClientData),
    component: CreateClientModal,
    auto: true,
    onSuccess,
  },
  getClient: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      clientKeys.detail(String(params.id ?? "")),
    invalidateKey: clientKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return clientsService.getOne(id);
    },
    component: ClientDetail,
    auto: false,
  },
  deleteClient: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      clientsService.remove((vars as { id: string }).id),
    confirm: {
      tone: "destructive" as const,
      title: () => opT("clients.detail.deleteConfirmTitle"),
      description: () => opT("clients.detail.deleteConfirmDescription"),
      confirmLabel: () => opT("clients.detail.deleteConfirmLabel"),
    },
    auto: false,
    onSuccess,
  },
  restoreClient: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      clientsService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
  /** `PATCH /clients/:id` — currently only the company profile tabs. */
  updateClientCompany: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (body: unknown) => {
      const { id, ...rest } = body as { id: string } & TUpdateClientData;
      return clientsService.update(id, rest);
    },
    component: EditClientCompanyModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /**
   * `PATCH /clients/:id` — the client's portal rights, switched straight from
   * the detail page (no form of its own).
   */
  updateClientPortal: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (body: unknown) => {
      const { id, ...rest } = body as { id: string } & Pick<
        TUpdateClientData,
        "portalAccess" | "canCancelSubscription"
      >;
      return clientsService.update(id, rest);
    },
    auto: false,
    onSuccess: refreshDetail,
  },
} satisfies Record<string, OpConfig>;
