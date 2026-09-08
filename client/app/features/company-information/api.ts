import type { ICompanyInformation } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * Company information nested under a user (business owner or client). Kept
 * as its own feature/service rather than bundled into `business`/`client`
 * responses — `GET /company-information/user/:userId` is a dedicated
 * endpoint so the frontend can fetch it as an independent, loosely-coupled
 * op instead of reading it off a parent entity.
 */
class CompanyInformationService extends BaseService<ICompanyInformation> {
  constructor() {
    super("/company-information");
  }

  getForUser(userId: string) {
    return this.getSingle<ICompanyInformation | null>(undefined, `/user/${userId}`);
  }

  /**
   * Every profile the user holds — the default one plus one per integration
   * its business has enabled. `getForUser` still returns only the default.
   */
  getProfilesForUser(userId: string) {
    return this.getSingle<ICompanyInformation[]>(
      undefined,
      `/user/${userId}/profiles`,
    );
  }
}

export const companyInformationService = new CompanyInformationService();
