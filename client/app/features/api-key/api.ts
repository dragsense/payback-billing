import type {
  IApiKey,
  ICreateApiKeyResponse,
  IMessageResponse,
  IPaginatedResponse,
  TCreateApiKeyData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Platform-owner-only: create/list/revoke the platform owner's API keys. */
class ApiKeysService extends BaseService<IApiKey, TCreateApiKeyData> {
  constructor() {
    super("/api-keys");
  }

  listKeys(params: { page?: number; limit?: number } = {}) {
    const { page = 1, limit = 20 } = params;
    return this.get<IApiKey>({ page, limit }) as Promise<
      IPaginatedResponse<IApiKey>
    >;
  }

  createKey(body: TCreateApiKeyData) {
    return this.post(body) as Promise<ICreateApiKeyResponse>;
  }

  revoke(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const apiKeysService = new ApiKeysService();
