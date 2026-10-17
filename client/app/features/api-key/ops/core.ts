import {
  EPermissionAction,
  EResource,
  EUserLevels,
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

/**
 * The server's `/api-keys` levels. A business owner is pinned to their own
 * business there; creating also needs the plan (see `getApiKeyAvailability`).
 */
const API_KEY_LEVELS = [EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN];

/** The platform owner's own API keys. */
const refreshApiKeys = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listApiKeys");
  invalidateQueriesKey(apiKeyKeys.all);
};

export const apiKeyOpsCore = {
  listApiKeys: {
    kind: "query" as const,
    allowedUserLevels: API_KEY_LEVELS,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: apiKeyKeys.list,
    invalidateKey: apiKeyKeys.all,
    fetch: (params: Record<string, unknown>) =>
      // `userId: ""` — the host page hasn't resolved whose keys yet; never
      // fall back to the caller's own while it loads.
      params.userId === ""
        ? Promise.resolve(null)
        : apiKeysService.listKeys({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        // Set by the user page: the keys of the person it shows.
        userId:
          typeof params.userId === "string" && params.userId
            ? params.userId
            : undefined,
      }),
    auto: true,
  },
  /** Whether the business's plan allows new keys — gates the create button. */
  getApiKeyAvailability: {
    kind: "query" as const,
    allowedUserLevels: API_KEY_LEVELS,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: apiKeyKeys.availability,
    invalidateKey: apiKeyKeys.all,
    fetch: (params: Record<string, unknown>) =>
      typeof params.userId === "string" && params.userId
        ? apiKeysService.availability(params.userId)
        : Promise.resolve(null),
    auto: false,
  },
  createApiKey: {
    kind: "mutation" as const,
    allowedUserLevels: API_KEY_LEVELS,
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
    allowedUserLevels: API_KEY_LEVELS,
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
