import type { IReceivablesAging } from "@payback-billing/contracts";
import { receivablesPageOps } from "~/features/receivables";
import { CurrencyFilter } from "~/features/settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Receivables" }];
}

export default function ReceivablesPage() {
  const { t } = useI18n();
  const agingOp = useOp(receivablesPageOps, "getReceivablesAging");
  const params = agingOp.kind === "query" ? agingOp.params : {};
  const setParams =
    agingOp.kind === "query" ? agingOp.setParams : () => undefined;
  const aging =
    agingOp.kind === "query"
      ? (agingOp.data as IReceivablesAging | undefined)
      : undefined;

  return (
    <Page
      title={t("receivables.title")}
      description={t("receivables.description")}
      actions={
        <CurrencyFilter
          params={params}
          setParams={setParams}
          applied={aging?.currency}
        />
      }
    >
      <OpsProvider store={receivablesPageOps}>
        {({ components }) => components.getReceivablesAging}
      </OpsProvider>
    </Page>
  );
}
