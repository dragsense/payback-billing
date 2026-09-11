import type {
  ICustomization,
  IPortalBootstrap,
  TUpdateCustomizationData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class CustomizationService extends BaseService<ICustomization> {
  constructor() {
    super("/customization");
  }

  getOne(businessId: string) {
    return this.getSingle<ICustomization>(undefined, `/${businessId}`);
  }

  update(businessId: string, body: TUpdateCustomizationData) {
    return this.patch<ICustomization, TUpdateCustomizationData>(
      body,
      undefined,
      `/${businessId}`,
    );
  }
}

class PortalBootstrapService extends BaseService<IPortalBootstrap> {
  constructor() {
    super("/portal-bootstrap");
  }

  /** Public — the host subdomain's presentation (null fields on the main domain). */
  fetch() {
    return this.getSingle<IPortalBootstrap>();
  }
}

export const customizationService = new CustomizationService();
export const portalBootstrapService = new PortalBootstrapService();
