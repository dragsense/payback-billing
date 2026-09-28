import {
  EPermissionAction,
  EResource,
  type TUpdateProfileData,
} from "@payback-billing/contracts";
import { refetchOp, type OpConfig, type OpsBag } from "~/ops";
import { profilesService } from "../api";
import { MyProfileForm } from "../form/my-profile-form";
import { UserProfileModal } from "../form/user-profile-modal";
import { profileKeys } from "../query-keys";

/**
 * Personal details, in two halves.
 *
 * `myProfileDetails` / `updateMyProfileDetails` need no permission — they are
 * `/profiles/me`, and anyone signed in may edit their own. The `getUserProfile`
 * / `updateUserProfile` pair is the operator side and is gated on the
 * `profiles` resource, so the edit button simply disappears for a user who
 * cannot use it.
 */
export const profileOpsCore = {
  myProfileDetails: {
    kind: "query" as const,
    fetch: () => profilesService.getMine(),
    queryKey: () => profileKeys.mine(),
    invalidateKey: profileKeys.mine(),
    queryOptions: { staleTime: 30_000 },
  },
  updateMyProfileDetails: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      profilesService.updateMine(vars as TUpdateProfileData),
    component: MyProfileForm,
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "myProfileDetails");
    },
  },
  getUserProfile: {
    kind: "query" as const,
    permission: {
      resource: EResource.PROFILES,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: (params: Record<string, unknown>) =>
      profileKeys.byUser(String(params.userId ?? "")),
    invalidateKey: profileKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve(null);
      return profilesService.getForUser(userId);
    },
    auto: false,
  },
  updateUserProfile: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PROFILES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { userId, ...body } = vars as TUpdateProfileData & {
        userId: string;
      };
      return profilesService.updateForUser(userId, body);
    },
    component: UserProfileModal,
    auto: true,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getUserProfile");
    },
  },
} satisfies Record<string, OpConfig>;
