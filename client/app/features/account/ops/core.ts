import type {
  TChangePasswordData,
  TUpdateUserData,
} from "@payback-billing/contracts";
import { refetchOp, type OpConfig, type OpsBag } from "~/ops";
import { accountService } from "../api";
import { AccountForm } from "../form/account-form";
import { ChangePasswordForm } from "../form/change-password-form";
import { accountKeys } from "../query-keys";

export const accountOpsCore = {
  myProfile: {
    kind: "query" as const,
    fetch: () => accountService.getMe(),
    queryKey: () => accountKeys.me(),
    invalidateKey: accountKeys.me(),
    queryOptions: { staleTime: 30_000 },
  },
  updateMe: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      accountService.updateMe(vars as TUpdateUserData),
    component: AccountForm,
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "myProfile");
    },
  },
  changePassword: {
    kind: "mutation" as const,
    mutate: (vars: unknown) =>
      accountService.changePassword(vars as TChangePasswordData),
    component: ChangePasswordForm,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
