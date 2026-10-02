import type {
  ICompany,
  IMessageResponse,
  IPaginatedResponse,
  TCompanyListQuery,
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

  list(query: Partial<TCompanyListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ICompany>({ page, limit, ...rest }) as Promise<
      IPaginatedResponse<ICompany>
    >;
  }

  getOne(id: string) {
    return this.getSingle<ICompany>(undefined, `/${id}`);
  }

  update(id: string, body: TUpdateCompanyData) {
    return this.patch<IMessageResponse>(body, undefined, `/${id}`);
  }

  /** `DELETE /companies/:id` — soft delete. */
  remove(id: string) {
    return this.delete(undefined, `/${id}`);
  }

  /** `PATCH /companies/:id/restore`. */
  restore(id: string) {
    return this.patch<ICompany>({}, undefined, `/${id}/restore`);
  }
}

export const companiesService = new CompaniesService();
