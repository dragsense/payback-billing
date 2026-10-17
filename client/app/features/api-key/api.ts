import type {
  IApiKey,
  IApiKeyAvailability,
  ICreateApiKeyResponse,
  IMessageResponse,
  IPaginatedResponse,
  TCreateApiKeyData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * A business's keys, held by its admin account. The platform owner names the
 * business with `userId` (its owner's id); a business owner always gets their
 * own, whatever is sent.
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

  /** Whether the business behind `userId` may get new keys (its plan). */
  availability(userId?: string) {
    return this.getSingle<IApiKeyAvailability>({ userId }, "/availability");
  }

  createKey(body: TCreateApiKeyData) {
    return this.post(body) as Promise<ICreateApiKeyResponse>;
  }

  revoke(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const apiKeysService = new ApiKeysService();
