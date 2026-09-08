import {
  EPermissionAction,
  EResource,
  type TCreateApiKeyForUserData,
  type TCreateBusinessIntegrationData,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  pickOps,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { businessesService } from "../api";
import { businessKeys } from "../query-keys";
import { apiKeysAdminService, apiKeyKeys } from "~/features/api-key";
import { businessIntegrationsService } from "~/features/business-integration";
import { businessIntegrationKeys } from "~/features/business-integration/query-keys";
import { businessSubscriptionOpsCore } from "~/features/business-subscription";
import { businessSubscriptionKeys } from "~/features/business-subscription/query-keys";
import { companyInformationOpsCore } from "~/features/company-information";
import { BusinessFormModal } from "../form/business-form-modal";
import { IntegrateModal } from "../form/integrate-modal";
import { CreateApiKeyModal } from "~/features/api-key/form/create-api-key-modal";
import { BusinessDetail } from "../view/business-detail";

const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusiness");
  refetchOp(ops, "listBusinessIntegrationsForBusiness");
  refetchOp(ops, "getBusinessBillingSummary");
  refetchOp(ops, "getCompanyInformationForUser");
  invalidateQueriesKey(businessKeys.all);
  invalidateQueriesKey(businessSubscriptionKeys.all);
  invalidateQueriesKey(businessIntegrationKeys.lists());
};

const refreshApiKeys = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listApiKeysForOwner");
  invalidateQueriesKey(apiKeyKeys.all);
};

export const businessDetailOpsCore = {
  getBusiness: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      businessKeys.detail(String(params.id ?? "")),
    invalidateKey: businessKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return businessesService.getOne(id, {
        _relations: ["user"],
      });
    },
    component: BusinessDetail,
    auto: false,
  },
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
      if (!businessId) {
        return Promise.resolve({
          data: [],
          page: 1,
          limit: 50,
          total: 0,
          lastPage: 1,
          hasNextPage: false,
        });
      }
      return businessIntegrationsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 50),
        businessId,
      });
    },
    auto: false,
  },
  /** `GET /businesses/:id/billing-summary` — independent of `getBusiness`. */
  getBusinessBillingSummary: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "" },
    queryKey: (params: Record<string, unknown>) =>
      businessKeys.billingSummary(String(params.businessId ?? "")),
    invalidateKey: businessKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const businessId =
        typeof params.businessId === "string" ? params.businessId : "";
      if (!businessId) return Promise.resolve(null);
      return businessesService.getBillingSummary(businessId);
    },
    auto: false,
  },
  ...pickOps(companyInformationOpsCore, ["getCompanyInformationForUser"]),
  updateBusinessFields: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBusinessData;
      return businessesService.update(id, body);
    },
    component: BusinessFormModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  updateBusinessOwner: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBusinessData;
      return businessesService.update(id, body);
    },
    component: BusinessFormModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  updateBusinessCompany: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBusinessData;
      return businessesService.update(id, body);
    },
    component: BusinessFormModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  createBusinessIntegration: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_INTEGRATIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      businessIntegrationsService.create(
        body as TCreateBusinessIntegrationData,
      ),
    component: IntegrateModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  listApiKeysForOwner: {
    kind: "query" as const,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "", page: 1, limit: 20 },
    queryKey: apiKeyKeys.list,
    invalidateKey: apiKeyKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) {
        return Promise.resolve({
          data: [],
          page: 1,
          limit: 20,
          total: 0,
          lastPage: 1,
          hasNextPage: false,
        });
      }
      return apiKeysAdminService.listForUser(userId, {
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
      });
    },
    auto: false,
  },
  createApiKeyForOwner: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      apiKeysAdminService.createForUser(body as TCreateApiKeyForUserData),
    component: CreateApiKeyModal,
    auto: true,
    onSuccess: refreshApiKeys,
  },
  revokeApiKeyForOwner: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.API_KEYS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      apiKeysAdminService.revoke((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refreshApiKeys,
  },
  ...pickOps(businessSubscriptionOpsCore, {
    activateBusinessSubscription: { onSuccess: refreshDetail },
  }),
} satisfies Record<string, OpConfig>;
