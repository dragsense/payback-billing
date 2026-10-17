import type {
  IAuthUser,
  IMessageResponse,
  IPaginatedResponse,
  ITwoFactorStatus,
  TOperatorTwoFactorData,
  TSetUserPasswordData,
  TUpdateUserData,
  TUserListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * One user by id (`GET /users/:id`). Its own feature/service rather than a
 * field bundled onto business/client responses, so any detail page can read
 * the person behind a record as an independent op.
 */
class UsersService extends BaseService<IAuthUser> {
  constructor() {
    super("/users");
  }

  /**
   * Searchable list for owner / user pickers. Server-side search, since the user
   * table is unbounded.
   */
  list(query: Partial<TUserListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IAuthUser>({ page, limit, ...rest }) as Promise<
      IPaginatedResponse<IAuthUser>
    >;
  }

  /** `PATCH /users/:id` — a business's owner, a client's portal account. */
  update(id: string, body: TUpdateUserData) {
    return this.patch<IAuthUser>(body, undefined, `/${id}`);
  }

  getOne(id: string) {
    return this.getSingle<IAuthUser>(undefined, `/${id}`);
  }

  /** `DELETE /users/:id` — soft delete + login disabled. */
  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  /** `PATCH /users/:id/restore` — undo a delete and re-enable login. */
  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }

  /** `GET /users/:id/two-factor` — one user's two-step methods. */
  getTwoFactor(id: string) {
    return this.getSingle<ITwoFactorStatus>(undefined, `/${id}/two-factor`);
  }

  /** `POST /users/:id/two-factor` — an operator switches one method. */
  setTwoFactor(id: string, body: TOperatorTwoFactorData) {
    return this.post<ITwoFactorStatus>(body, undefined, `/${id}/two-factor`);
  }

  /** `POST /users/:id/reset-password` — an operator sets one account's login password. */
  setPassword(id: string, body: TSetUserPasswordData) {
    return this.post<IMessageResponse>(
      body,
      undefined,
      `/${id}/reset-password`,
    );
  }
}

export const usersService = new UsersService();
