export { accountOpsCore } from "./core";

import { authKeys, authOpsCore } from "~/features/auth";
import {
  createOps,
  invalidateQueriesKey,
  pickOps,
  refetchOp,
  type OpsBag,
} from "~/ops";
import { accountOpsCore } from "./core";

export const accountPageOps = createOps({
  id: "account-page",
  scope: "page",
  ops: {
    ...pickOps(accountOpsCore, ["myProfile", "changePassword"]),
    // "Sign out of all devices" — owned by auth.
    ...pickOps(authOpsCore, ["logoutAll"]),
    // The session carries the user's name/email — refresh it after an edit.
    ...pickOps(accountOpsCore, {
      updateMe: {
        onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
          refetchOp(ops, "myProfile");
          invalidateQueriesKey(authKeys.session());
        },
      },
    }),
  },
});
