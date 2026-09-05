import type {
  IBusiness,
  IMessageResponse,
  IPaginatedResponse,
  TBusinessListQuery,
  TCreateBusinessResponse,
  TCreateBusinessWithUserData,
  TGetQuery,
  TUpdateBusinessData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessesService extends BaseService<
  IBusiness,
  TCreateBusinessWithUserData,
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
      ...rest,
    }) as Promise<IPaginatedResponse<IBusiness>>;
  }

  getOne(id: string, query: TGetQuery = {}) {
    return this.getSingle<IBusiness & Record<string, unknown>>(query, `/${id}`);
  }

  create(body: TCreateBusinessWithUserData) {
    return this.post(body) as Promise<TCreateBusinessResponse>;
  }

  update(id: string, body: TUpdateBusinessData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const businessesService = new BusinessesService();
