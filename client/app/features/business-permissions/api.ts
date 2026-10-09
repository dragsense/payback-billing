import type {
  IBusinessPermission,
  IMessageResponse,
  TSetBusinessPermissionAccessData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** The permission catalog as the platform owner manages it. */
class BusinessPermissionsService extends BaseService<IBusinessPermission> {
  constructor() {
    super("/business-permissions");
  }

  /** Every permission with whether businesses are offered it (unpaginated). */
  list() {
    return this.getAll<IBusinessPermission>();
  }

  setAllowed(body: TSetBusinessPermissionAccessData) {
    return this.patch<IMessageResponse, TSetBusinessPermissionAccessData>(
      body,
    );
  }
}

export const businessPermissionsService = new BusinessPermissionsService();
