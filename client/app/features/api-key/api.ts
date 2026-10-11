import type {
  IApiKey,
  ICreateApiKeyResponse,
  IMessageResponse,
  IPaginatedResponse,
  TCreateApiKeyData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * Platform-owner-only. Keys are the platform owner's own, or — with a
 * `userId` — a business's, held by that business's admin account.
 */
class ApiKeysService extends BaseService<IApiKey, TCreateApiKeyData> {
  constructor() {
    super("/api-keys");
  }

  /** `userId` — whose keys; a business owner's id lists their business's. */
  listKeys(params: { page?: number; limit?: number; userId?: string } = {}) {
    const { page = 1, limit = 20, userId } = params;
    return this.get<IApiKey>({ page, limit, userId }) as Promise<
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
