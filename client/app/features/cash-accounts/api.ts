import type {
  ICashAccount,
  ICashBook,
  IMessageResponse,
  IPaginatedResponse,
  TCashAccountListQuery,
  TCashBookQuery,
  TCreateCashAccountData,
  TCreateCashAccountResponse,
  TUpdateCashAccountData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class CashAccountsService extends BaseService<
  ICashAccount,
  TCreateCashAccountData,
  TUpdateCashAccountData
> {
  constructor() {
    super("/cash-accounts");
  }

  /** A page of accounts, each with what is in it now. */
  list(query: Partial<TCashAccountListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ICashAccount>({ page, limit, ...rest }) as Promise<
      IPaginatedResponse<ICashAccount>
    >;
  }

  /** One account's book with a running balance. */
  book(id: string, query: TCashBookQuery = {}) {
    return this.getSingle<ICashBook>(query, `/${id}/book`);
  }

  create(body: TCreateCashAccountData) {
    return this.post(body) as Promise<TCreateCashAccountResponse>;
  }

  update(id: string, body: TUpdateCashAccountData) {
    return this.patch<IMessageResponse>(body, undefined, `/${id}`);
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const cashAccountsService = new CashAccountsService();
