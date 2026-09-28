import type {
  IBusinessFeatures,
  TUpdateBusinessFeaturesData,
} from "@payback-billing/contracts";
import { apiRequest, buildApiUrl } from "~/lib/api";

/**
 * A business's feature overrides, on their own endpoint.
 *
 * Not a `BaseService`: the resource is keyed by `businessId` rather than by an
 * id of its own, so the two calls are written out rather than inherited.
 */
export const businessFeaturesService = {
  get(businessId: string) {
    return apiRequest<IBusinessFeatures>(
      buildApiUrl(`/business-features/${businessId}`),
      "GET",
    );
  },

  update(businessId: string, body: TUpdateBusinessFeaturesData) {
    return apiRequest<IBusinessFeatures>(
      buildApiUrl(`/business-features/${businessId}`),
      "PATCH",
      body,
    );
  },
};
