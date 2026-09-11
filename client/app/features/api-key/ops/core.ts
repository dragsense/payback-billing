import {
  EPermissionAction,
  EResource,
  type TCreateApiKeyData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { apiKeysService } from "../api";
import { apiKeyKeys } from "../query-keys";
import { CreateApiKeyModal } from "../form/create-api-key-modal";

/** The platform owner's own API keys. */
const refreshApiKeys = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listApiKeys");
  invalidateQueriesKey(apiKeyKeys.all);
};

export const apiKeyOpsCore = {
  listApiKeys: {
    kind: "query" as const,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: apiKeyKeys.list,
    invalidateKey: apiKeyKeys.all,
    fetch: (params: Record<string, unknown>) =>
      apiKeysService.listKeys({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
      }),
    auto: true,
  },
  createApiKey: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      apiKeysService.createKey(body as TCreateApiKeyData),
    component: CreateApiKeyModal,
    auto: true,
    onSuccess: refreshApiKeys,
  },
  revokeApiKey: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      apiKeysService.revoke((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshApiKeys,
  },
} satisfies Record<string, OpConfig>;
