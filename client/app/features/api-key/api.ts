import type {
  IApiKey,
  ICreateApiKeyResponse,
  IMessageResponse,
  IPaginatedResponse,
  TCreateApiKeyForUserData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Platform-owner-only: mint/list/revoke API keys on behalf of any user. */
class ApiKeysAdminService extends BaseService<
  IApiKey,
  TCreateApiKeyForUserData
> {
  constructor() {
    super("/api-keys");
  }

  listForUser(
    userId: string,
    params: { page?: number; limit?: number } = {},
  ) {
    const { page = 1, limit = 20 } = params;
    return this.get<IApiKey>(
      { page, limit, userId },
      "/admin",
    ) as Promise<IPaginatedResponse<IApiKey>>;
  }

  createForUser(body: TCreateApiKeyForUserData) {
    return this.post(body, undefined, "/admin") as Promise<
      ICreateApiKeyResponse
    >;
  }

  revoke(id: string) {
    return this.delete(undefined, `/admin/${id}`) as Promise<IMessageResponse>;
  }
}

export const apiKeysAdminService = new ApiKeysAdminService();
