import { createOps, pickOps } from "~/ops";
import { apiKeyOpsCore } from "~/features/api-key";
import { profileOpsCore } from "~/features/profile";
import { userOpsCore } from "./core";

/**
 * The user detail page.
 *
 * Everything here keys on `userId`: the person, their profile, their API keys,
 * their password and their login state. Nothing is business-scoped, so the same
 * pack serves a business's owner and a client's portal account.
 */
export const userDetailOps = createOps({
  id: "user-detail",
  scope: "page",
  ops: [
    pickOps(userOpsCore, ["getUser", "updateUser", "setUserPassword"]),
    pickOps(profileOpsCore, ["getUserProfile", "updateUserProfile"]),
    pickOps(apiKeyOpsCore, ["listApiKeys", "createApiKey", "revokeApiKey"]),
  ],
});
