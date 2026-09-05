import { Page } from "~/layouts/page";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { AccountForm } from "./account-form";
import { ChangePasswordForm } from "./change-password-form";

/** Auto-mounted account page: profile + password in two columns. */
export function AccountPage({ store }: QueryOpComponentProps) {
  const { t } = useI18n();
  const updateMe = useOp(store, "updateMe");
  const changePassword = useOp(store, "changePassword");

  if (updateMe.kind !== "mutation" || changePassword.kind !== "mutation") {
    return null;
  }

  return (
    <Page title={t("account.title")} description={t("account.description")}>
      <div className="grid gap-6 lg:grid-cols-2">
        <AccountForm
          store={store}
          submit={updateMe.submit}
          run={updateMe.run}
          isPending={updateMe.isPending}
          isError={updateMe.isError}
          error={updateMe.error}
          isOpen={updateMe.isOpen}
          payload={updateMe.payload}
          open={updateMe.open}
          close={updateMe.close}
        />
        <ChangePasswordForm
          store={store}
          submit={changePassword.submit}
          run={changePassword.run}
          isPending={changePassword.isPending}
          isError={changePassword.isError}
          error={changePassword.error}
          isOpen={changePassword.isOpen}
          payload={changePassword.payload}
          open={changePassword.open}
          close={changePassword.close}
        />
      </div>
    </Page>
  );
}
