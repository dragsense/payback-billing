import type {
  TChangePasswordData,
  TUpdateMeData,
} from "@payback-billing/contracts";
import { invalidateQueriesKey, refetchOp, type OpConfig, type OpsBag } from "~/ops";
import { authKeys } from "~/features/auth/query-keys";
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
      accountService.updateMe(vars as TUpdateMeData),
    component: AccountForm,
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "myProfile");
      invalidateQueriesKey(authKeys.session());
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
