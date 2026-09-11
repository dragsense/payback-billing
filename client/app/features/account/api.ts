import type {
  IAuthUser,
  IMessageResponse,
  TChangePasswordData,
  TUpdateUserData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class AccountService extends BaseService<IAuthUser, TUpdateUserData, TUpdateUserData> {
  constructor() {
    super("/users");
  }

  getMe() {
    return this.getSingle<IAuthUser>(undefined, "/me");
  }

  updateMe(body: TUpdateUserData) {
    return this.patch<IAuthUser>(body, undefined, "/me");
  }

  changePassword(body: TChangePasswordData) {
    return this.patch<IMessageResponse>(
      body as unknown as TUpdateUserData,
      undefined,
      "/me/password",
    );
  }
}

export const accountService = new AccountService();
