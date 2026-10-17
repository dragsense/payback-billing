import { createOps, pickOps } from "~/ops";
import { profileOpsCore } from "~/features/profile";
import { userOpsCore } from "./core";

/**
 * The user detail page.
 *
 * Everything here keys on `userId`: the person, their profile, their password
 * and their login state. API keys live on the business page. Nothing is business-scoped, so the same
 * pack serves a business's owner and a client's portal account.
 */
export const userDetailOps = createOps({
  id: "user-detail",
  scope: "page",
  ops: [
    pickOps(userOpsCore, [
      "getUser",
      "updateUser",
      "setUserPassword",
      "getUserTwoFactor",
      "setUserTwoFactor",
    ]),
    pickOps(profileOpsCore, ["getUserProfile", "updateUserProfile"]),  ],
});
