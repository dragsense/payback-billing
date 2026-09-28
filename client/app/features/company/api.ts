import type {
  ICompany,
  IMessageResponse,
  TUpdateCompanyData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * Companies are read through whichever record owns them, but edited here: the
 * NTN rules are the company's own, so `PATCH /companies/:id` is the one place
 * that enforces them.
 */
class CompaniesService extends BaseService<ICompany, TUpdateCompanyData> {
  constructor() {
    super("/companies");
  }

  getOne(id: string) {
    return this.getSingle<ICompany>(undefined, `/${id}`);
  }

  update(id: string, body: TUpdateCompanyData) {
    return this.patch<IMessageResponse>(body, undefined, `/${id}`);
  }
}

export const companiesService = new CompaniesService();
