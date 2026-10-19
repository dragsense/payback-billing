import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type TCreateBusinessIntegrationData,
  type TSetBusinessIntegrationTokenData,
  type TUpdateBusinessIntegrationData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { businessIntegrationsService } from "../api";
import { businessIntegrationKeys } from "../query-keys";
import { IntegrateModal } from "../form/integrate-modal";
import { IntegrationTokenModal } from "../form/integration-token-modal";

const refreshIntegrations = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listBusinessIntegrationsForBusiness");
  invalidateQueriesKey(businessIntegrationKeys.lists());
};

const EMPTY_PAGE = {
  data: [],
  page: 1,
  limit: 50,
  total: 0,
  lastPage: 1,
  hasNextPage: false,
};

export const businessIntegrationOpsCore = {
  listBusinessIntegrationsForBusiness: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "", page: 1, limit: 50 },
    queryKey: businessIntegrationKeys.list,
    invalidateKey: businessIntegrationKeys.lists(),
    fetch: (params: Record<string, unknown>) => {
      const businessId =
        typeof params.businessId === "string" ? params.businessId : "";
      if (!businessId) return Promise.resolve(EMPTY_PAGE);
      return businessIntegrationsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 50),
        businessId,
        deleted: params.deleted === true || undefined,
      });
    },
    auto: false,
  },
  /** Allowed types follow the business's active plan — see `IntegrateModal`. */
  createBusinessIntegration: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER],
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      businessIntegrationsService.create(body as TCreateBusinessIntegrationData),
    component: IntegrateModal,
    auto: true,
    onSuccess: refreshIntegrations,
  },
  /** Opened with the row; the same modal edits the profile (type is fixed). */
  updateBusinessIntegration: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as TUpdateBusinessIntegrationData & { id: string };
      return businessIntegrationsService.update(id, body);
    },
    component: IntegrateModal,
    auto: true,
    onSuccess: refreshIntegrations,
  },
  /** Opened with `{ ...row, environment }` — sets that account's token. */
  setBusinessIntegrationToken: {
    kind: "mutation" as const,
    // Tokens are the platform owner's alone; the server checks it as well.
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER],
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, environment, token } = vars as TSetBusinessIntegrationTokenData & {
        id: string;
      };
      return businessIntegrationsService.setToken(id, { environment, token });
    },
    component: IntegrationTokenModal,
    auto: true,
    onSuccess: refreshIntegrations,
  },
  /**
   * Switching an integration on or off — its own action, never part of the
   * form, and the platform owner's alone.
   */
  enableBusinessIntegration: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER],
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      businessIntegrationsService.setEnabled((vars as { id: string }).id, true),
    confirm: true,
    auto: false,
    onSuccess: refreshIntegrations,
  },
  disableBusinessIntegration: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER],
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      businessIntegrationsService.setEnabled((vars as { id: string }).id, false),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshIntegrations,
  },
  deleteBusinessIntegration: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER],
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      businessIntegrationsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshIntegrations,
  },
  restoreBusinessIntegration: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER],
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      businessIntegrationsService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess: refreshIntegrations,
  },
} satisfies Record<string, OpConfig>;
