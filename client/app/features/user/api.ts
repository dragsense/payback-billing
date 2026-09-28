import type {
  IAuthUser,
  IPaginatedResponse,
  TQuery,
  TUpdateUserData,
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
  list(query: Partial<TQuery> = {}) {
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
}

export const usersService = new UsersService();
