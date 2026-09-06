import type {
  IClient,
  IMessageResponse,
  IPaginatedResponse,
  TClientListQuery,
  TCreateClientData,
  TCreateClientResponse,
  TUpdateClientData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientsService extends BaseService<
  IClient,
  TCreateClientData,
  TUpdateClientData
> {
  constructor() {
    super("/clients");
  }

  list(query: Partial<TClientListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IClient>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IClient>>;
  }

  getOne(id: string) {
    return this.getSingle<IClient & Record<string, unknown>>(undefined, `/${id}`);
  }

  create(body: TCreateClientData) {
    return this.post(body) as Promise<TCreateClientResponse>;
  }

  update(id: string, body: TUpdateClientData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const clientsService = new ClientsService();
