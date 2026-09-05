import type {
  IAuthUser,
  IMessageResponse,
  TChangePasswordData,
  TUpdateMeData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class AccountService extends BaseService<IAuthUser, TUpdateMeData, TUpdateMeData> {
  constructor() {
    super("/users");
  }

  getMe() {
    return this.getSingle<IAuthUser>(undefined, "/me");
  }

  updateMe(body: TUpdateMeData) {
    return this.patch<IAuthUser>(body, undefined, "/me");
  }

  changePassword(body: TChangePasswordData) {
    return this.patch<IMessageResponse>(
      body as unknown as TUpdateMeData,
      undefined,
      "/me/password",
    );
  }
}

export const accountService = new AccountService();
