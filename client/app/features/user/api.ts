import type { IAuthUser } from "@payback-billing/contracts";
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

  getOne(id: string) {
    return this.getSingle<IAuthUser>(undefined, `/${id}`);
  }
}

export const usersService = new UsersService();
