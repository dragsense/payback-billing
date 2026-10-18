import { OpsProvider } from "~/ops";
import { accountPageOps } from "~/features/account";
import {
  LogoutAllCard,
  TrustedDevicesCard,
  TwoFactorSettingsCard,
} from "~/features/auth";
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
            {/* Own row: devices on the left (the list grows), security on the right. */}
            <div className="grid grid-cols-1 items-start gap-6 *:min-w-0 lg:col-span-2 xl:grid-cols-2">
              <TrustedDevicesCard store={accountPageOps} />
              <TwoFactorSettingsCard store={accountPageOps} />
            </div>
          </div>
        )}
      </OpsProvider>
    </Page>
  );
}
