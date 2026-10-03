import type {
  IBusiness,
  ICustomDomainDns,
  IImpersonationLink,
  IMessageResponse,
  IPaginatedResponse,
  TBusinessListQuery,
  ICreateBusinessResponse,
  TCreateBusinessData,
  TQuery,
  TUpdateBusinessData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessesService extends BaseService<
  IBusiness,
  TCreateBusinessData,
  TUpdateBusinessData
> {
  constructor() {
    super("/businesses");
  }

  list(query: Partial<TBusinessListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IBusiness>({
      page,
      limit,
      _relations: ["user"],
      ...rest,
    }) as Promise<
      IPaginatedResponse<
        IBusiness & {
          user?: { firstName?: string; lastName?: string; email?: string } | null;
        }
      >
    >;
  }

  /**
   * What the business must add at its DNS provider to point a domain it owns
   * here. Deployment info from the server, never hardcoded in the client.
   */
  getCustomDomainDns() {
    return this.getSingle<ICustomDomainDns>({}, "/custom-domain-dns");
  }

  getOne(id: string, query: Partial<TQuery> = {}) {
    return this.getSingle<IBusiness & Record<string, unknown>>(query, `/${id}`);
  }

  create(body: TCreateBusinessData) {
    return this.post(body) as Promise<ICreateBusinessResponse>;
  }

  update(id: string, body: TUpdateBusinessData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`);
  }

  deactivate(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/deactivate`);
  }

  activate(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/activate`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }

  /** Platform owner "open business" — login link for that business's admin. */
  impersonate(id: string) {
    return this.post<IImpersonationLink>({}, undefined, `/${id}/impersonate`);
  }

  /** Business owner "open business" — login link for their own business's admin. */
  impersonateMyBusiness() {
    return this.post<IImpersonationLink>(
      {},
      undefined,
      "/impersonate-my-business",
    );
  }
}

export const businessesService = new BusinessesService();
