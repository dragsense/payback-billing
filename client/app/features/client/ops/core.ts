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
  refetchOp(ops, "getCompanyInformationForUser");
  refetchOp(ops, "getCompanyProfilesForUser");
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
  /**
   * Integration types this business's clients may hold a company profile for
   * — drives the tabs in the client form. Served by `clients`, so it needs no
   * `BUSINESS_INTEGRATIONS` permission.
   */
  listClientCompanyProfileOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: () => clientKeys.companyProfileOptions(),
    invalidateKey: clientKeys.companyProfileOptions(),
    fetch: () => clientsService.listCompanyProfileOptions(),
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
  /** Blocks the client's login — refused while a subscription is active. */
  deactivateClient: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      clientsService.deactivate((vars as { id: string }).id),
    confirm: {
      tone: "destructive" as const,
      title: () => opT("clients.detail.deactivateConfirmTitle"),
      description: () => opT("clients.detail.deactivateConfirmDescription"),
      confirmLabel: () => opT("clients.detail.deactivate"),
    },
    auto: false,
    onSuccess,
  },
  activateClient: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CLIENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      clientsService.activate((vars as { id: string }).id),
    confirm: {
      tone: "default" as const,
      title: () => opT("clients.detail.activateConfirmTitle"),
      description: () => opT("clients.detail.activateConfirmDescription"),
      confirmLabel: () => opT("clients.detail.activate"),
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
} satisfies Record<string, OpConfig>;
