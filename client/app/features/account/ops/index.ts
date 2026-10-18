export { accountOpsCore } from "./core";

import { authKeys, authOpsCore } from "~/features/auth";
import { profileOpsCore } from "~/features/profile";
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
  ops: [
    pickOps(accountOpsCore, ["myProfile", "changePassword"]),
    // Personal details (phone, address) — owned by profile, edited through
    // `/profiles/me`, which needs no permission beyond being signed in.
    pickOps(profileOpsCore, ["myProfileDetails", "updateMyProfileDetails"]),
    // "Sign out of all devices" — owned by auth.
    pickOps(authOpsCore, ["logoutAll"]),
    // Security — two-step sign-in, owned by auth.
    pickOps(authOpsCore, [
      "twoFactorStatus",
      "setupTotp",
      "confirmTotp",
      "setupEmailOtp",
      "confirmEmailOtp",
      "disableTwoFactor",
      "setPreferredTwoFactor",
      "regenerateRecoveryCodes",
      "trustedDevices",
      "setTrustedDeviceSettings",
      "removeTrustedDevice",
      "removeAllTrustedDevices",
    ]),
    // The session carries the user's name/email — refresh it after an edit.
    pickOps(accountOpsCore, {
      updateMe: {
        onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
          refetchOp(ops, "myProfile");
          invalidateQueriesKey(authKeys.session());
        },
      },
    }),
  ],
});
