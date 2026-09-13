import type {
  EIntegrationType,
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
      _relations: ["user"],
      ...rest,
    }) as Promise<IPaginatedResponse<IClient>>;
  }

  getOne(id: string) {
    return this.getSingle<IClient & Record<string, unknown>>(
      { _relations: ["user"] },
      `/${id}`,
    );
  }

  /**
   * Integration types a client of this business may hold a company profile
   * for — one tab per entry in the client form. Served by `clients` rather
   * than `business-integrations` so the form needs no extra permission.
   */
  listCompanyProfileOptions() {
    return this.getSingle<EIntegrationType[]>(
      undefined,
      "/company-profile-options",
    );
  }

  create(body: TCreateClientData) {
    return this.post(body) as Promise<TCreateClientResponse>;
  }

  update(id: string, body: TUpdateClientData) {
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
}

export const clientsService = new ClientsService();
