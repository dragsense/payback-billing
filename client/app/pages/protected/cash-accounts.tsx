import { Button } from "~/components/ui/button";
import { cashAccountsListOps } from "~/features/cash-accounts";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Cash and bank" }];
}

export default function CashAccountsPage() {
  const { t } = useI18n();
  const createOp = useOp(cashAccountsListOps, "createCashAccount");

  return (
    <Page
      title={t("cashAccounts.title")}
      description={t("cashAccounts.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("cashAccounts.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={cashAccountsListOps}>
        {({ components }) => components.listCashAccounts}
      </OpsProvider>
    </Page>
  );
}
