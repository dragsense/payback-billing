import { OpsProvider } from "~/ops";
import { accountPageOps } from "~/features/account";
import { LogoutAllCard, TwoFactorSettingsCard } from "~/features/auth";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";

export function meta() {
  return [{ title: "Account" }];
}

export default function AccountRoute() {
  const { t } = useI18n();

  return (
    <Page title={t("account.title")} description={t("account.description")}>
      <OpsProvider store={accountPageOps}>
        {({ components }) => (
          <div className="grid gap-6 lg:grid-cols-2">
            {components.updateMe}
            {components.updateMyProfileDetails}
            {components.changePassword}
            <LogoutAllCard store={accountPageOps} />
            <TwoFactorSettingsCard store={accountPageOps} />
          </div>
        )}
      </OpsProvider>
    </Page>
  );
}
