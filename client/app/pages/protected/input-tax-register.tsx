import { inputTaxRegisterOps } from "~/features/purchases";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Input tax register" }];
}

export default function InputTaxRegisterPage() {
  const { t } = useI18n();

  return (
    <Page title={t("inputTax.title")} description={t("inputTax.description")}>
      <OpsProvider store={inputTaxRegisterOps}>
        {({ components }) => components.listInputTaxRecords}
      </OpsProvider>
    </Page>
  );
}
