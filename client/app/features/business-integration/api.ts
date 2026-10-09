import type {
  IBusinessIntegration,
  IMessageResponse,
  IPaginatedResponse,
  TBusinessIntegrationListQuery,
  TCreateBusinessIntegrationData,
  TCreateBusinessIntegrationResponse,
  TUpdateBusinessIntegrationData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessIntegrationsService extends BaseService<
  IBusinessIntegration,
  TCreateBusinessIntegrationData,
  TUpdateBusinessIntegrationData
> {
  constructor() {
    super("/business-integrations");
  }

  list(query: Partial<TBusinessIntegrationListQuery> = {}) {
    const { page = 1, limit = 50, ...rest } = query;
    return this.get<IBusinessIntegration>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IBusinessIntegration>>;
  }

  create(body: TCreateBusinessIntegrationData) {
    return this.post(body) as Promise<TCreateBusinessIntegrationResponse>;
  }

  update(id: string, body: TUpdateBusinessIntegrationData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  /** Platform owner only — see the controller. */
  setEnabled(id: string, enabled: boolean) {
    return this.patch<IMessageResponse>(
      {},
      undefined,
      `/${id}/${enabled ? "enable" : "disable"}`,
    );
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

export const businessIntegrationsService = new BusinessIntegrationsService();
