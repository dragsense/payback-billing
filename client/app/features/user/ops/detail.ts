import { createOps, pickOps } from "~/ops";
import { apiKeyOpsCore } from "~/features/api-key";
import { authOpsCore } from "~/features/auth";
import { profileOpsCore } from "~/features/profile";
import { userOpsCore } from "./core";

/**
 * The owner detail page.
 *
 * Everything here keys on `userId`: the person, their profile, their API keys,
 * their password and their login state. Nothing is business-scoped, so the same
 * pack serves a business's owner and a client's portal account.
 */
export const ownerDetailOps = createOps({
  id: "owner-detail",
  scope: "page",
  ops: [
    pickOps(userOpsCore, ["getUser", "updateUser"]),
    pickOps(profileOpsCore, ["getUserProfile", "updateUserProfile"]),
    pickOps(authOpsCore, ["setUserPassword"]),
    pickOps(apiKeyOpsCore, ["listApiKeys", "createApiKey", "revokeApiKey"]),
  ],
});
