import { Button } from "~/components/ui/button";
import { isLookupKind, lookupsPageOps } from "~/features/lookups";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Lookups" }];
}

export default function LookupsRoute() {
  const { t } = useI18n();
  const createOp = useOp(lookupsPageOps, "createLookup");
  const listOp = useOp(lookupsPageOps, "listLookups");
  const params = listOp.kind === "query" ? listOp.params : {};
  const kind = isLookupKind(params.kind) ? params.kind : "hs-codes";

  return (
    <Page
      title={t("lookups.title")}
      description={t("lookups.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open({ kind })}>
            {t("lookups.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={lookupsPageOps}>
        {({ components }) => components.listLookups}
      </OpsProvider>
    </Page>
  );
}
