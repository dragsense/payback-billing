import {
  EPermissionAction,
  EResource,
  type TCreateClientData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { clientsService } from "../api";
import { clientKeys } from "../query-keys";
import { CreateClientModal } from "../form/create-client-modal";
import { ClientList } from "../list/client-list";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listClients");
  invalidateQueriesKey(clientKeys.lists());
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
} satisfies Record<string, OpConfig>;
