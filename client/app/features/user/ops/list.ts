import { createOps, pickOps } from "~/ops";
// Direct core import — the auth barrel pulls in login pages.
import { authOpsCore } from "~/features/auth/ops/core";
import { userOpsCore } from "./core";
import { userEditOps } from "./bundles";

/**
 * The users page: the list with its filters and trash view, editing a person,
 * setting their password, and delete / restore.
 */
export const usersListOps = createOps({
  id: "users-list",
  scope: "page",
  ops: [
    pickOps(userOpsCore, ["listUsers", "deleteUser", "restoreUser"]),
    userEditOps(),
    pickOps(authOpsCore, ["setUserPassword"]),
  ],
});
