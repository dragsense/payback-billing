import type { IPayablesAging } from "@payback-billing/contracts";
import { payablesPageOps } from "~/features/payables";
import { CurrencyFilter } from "~/features/settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Payables" }];
}

export default function PayablesPage() {
  const { t } = useI18n();
  const agingOp = useOp(payablesPageOps, "getPayablesAging");
  const params = agingOp.kind === "query" ? agingOp.params : {};
  const setParams =
    agingOp.kind === "query" ? agingOp.setParams : () => undefined;
  const aging =
    agingOp.kind === "query"
      ? (agingOp.data as IPayablesAging | undefined)
      : undefined;

  return (
    <Page
      title={t("payables.title")}
      description={t("payables.description")}
      actions={
        <CurrencyFilter
          params={params}
          setParams={setParams}
          applied={aging?.currency}
        />
      }
    >
      <OpsProvider store={payablesPageOps}>
        {({ components }) => components.getPayablesAging}
      </OpsProvider>
    </Page>
  );
}
