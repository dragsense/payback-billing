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

/**
 * Shape of `GET /clients/:id/billing-summary` — fetched as its own op (see
 * `getClientBillingSummary` in `ops/detail-core.ts`), not bundled onto the
 * client entity.
 */
export type IClientBillingSummary = {
  subscription: {
    id: string;
    planTitle: string;
    isActive: boolean;
    trialEndsAt: string | null;
    accessUntil: string | null;
    price: number | null;
  } | null;
  outstandingBalance: number;
  recentBillings: Array<{
    id: string;
    title: string;
    amount: number;
    status: string;
    issueDate: string;
    dueDate: string;
  }>;
};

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

  getBillingSummary(id: string) {
    return this.getSingle<IClientBillingSummary>(undefined, `/${id}/billing-summary`);
  }

  create(body: TCreateClientData) {
    return this.post(body) as Promise<TCreateClientResponse>;
  }

  update(id: string, body: TUpdateClientData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const clientsService = new ClientsService();
