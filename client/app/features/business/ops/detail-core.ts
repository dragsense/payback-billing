import {
  EPermissionAction,
  EResource,
  type TCreateBusinessIntegrationData,
  type TCreateBusinessSubscriptionData,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { businessesService } from "../api";
import { businessKeys } from "../query-keys";
import { businessIntegrationsService } from "~/features/business-integration";
import { businessIntegrationKeys } from "~/features/business-integration/query-keys";
import { businessSubscriptionsService } from "~/features/business-subscription/api";
import { businessSubscriptionKeys } from "~/features/business-subscription/query-keys";
import { ActivateSubscriptionModal } from "../form/activate-subscription-modal";
import { EditBusinessFieldsModal } from "../form/edit-business-fields-modal";
import { EditCompanyModal } from "../form/edit-company-modal";
import { EditOwnerModal } from "../form/edit-owner-modal";
import { IntegrateModal } from "../form/integrate-modal";
import { BusinessDetail } from "../view/business-detail";

const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusiness");
  refetchOp(ops, "listBusinessSubscriptionsForBusiness");
  refetchOp(ops, "listBusinessIntegrationsForBusiness");
  invalidateQueriesKey(businessKeys.all);
  invalidateQueriesKey(businessSubscriptionKeys.lists());
  invalidateQueriesKey(businessIntegrationKeys.lists());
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
  listBusinessSubscriptionsForBusiness: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "", page: 1, limit: 50 },
    queryKey: businessSubscriptionKeys.list,
    invalidateKey: businessSubscriptionKeys.lists(),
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
      return businessSubscriptionsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 50),
        businessId,
      });
    },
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
    component: EditBusinessFieldsModal,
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
    component: EditOwnerModal,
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
    component: EditCompanyModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  activateBusinessSubscription: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS_SUBSCRIPTIONS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      businessSubscriptionsService.create(
        body as TCreateBusinessSubscriptionData,
      ),
    component: ActivateSubscriptionModal,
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
} satisfies Record<string, OpConfig>;
