import type { IProfile, TUpdateProfileData } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * A user's personal details — phone, address, where they're based. Name and
 * email live on the user record and are edited through `account` / `user`,
 * so this service never touches them.
 *
 * `/me` is what a signed-in person uses on their own account; `/user/:id` is
 * the operator route behind the business and client detail pages.
 */
class ProfilesService extends BaseService<IProfile> {
  constructor() {
    super("/profiles");
  }

  getMine() {
    return this.getSingle<IProfile>(undefined, "/me");
  }

  updateMine(body: TUpdateProfileData) {
    return this.patch<IProfile, TUpdateProfileData>(body, undefined, "/me");
  }

  getForUser(userId: string) {
    return this.getSingle<IProfile>(undefined, `/user/${userId}`);
  }

  updateForUser(userId: string, body: TUpdateProfileData) {
    return this.patch<IProfile, TUpdateProfileData>(
      body,
      undefined,
      `/user/${userId}`,
    );
  }
}

export const profilesService = new ProfilesService();
