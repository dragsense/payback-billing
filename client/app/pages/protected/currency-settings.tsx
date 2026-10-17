import { currencySettingsPageOps } from "~/features/settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Currency settings" }];
}

export default function CurrencySettingsRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("routes.currencySettings")}
      description={t("settings.currency.description")}
    >
      <OpsProvider store={currencySettingsPageOps} />
    </Page>
  );
}
