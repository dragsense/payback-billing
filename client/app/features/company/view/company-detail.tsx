import {
  Archive,
  Building2,
  Pencil,
  Plus,
  Receipt,
  Upload,
} from "lucide-react";
import type { ICompany } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { DetailBoolean, DetailField } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { OpsComponent, useMaybeOp, type QueryOpComponentProps } from "~/ops";

/**
 * Everything that belongs to a company: its registration details, and the
 * billings raised against it.
 *
 * The billings are here rather than on the business or client page because
 * `billings.companyId` is the link — a billing is issued to a company, so this
 * is where its invoices actually live.
 */
export function CompanyDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const editCompany = useMaybeOp(store, "updateCompany");
  const createBilling = useMaybeOp(store, "createBilling");
  const importBillings = useMaybeOp(store, "importBillingsExcel");
  const company = data as ICompany | null | undefined;

  if (isPending && !company) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("companyInformation.detail.loading")}
      </p>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error
          ? error.message
          : t("companyInformation.detail.loadFailed")}
      </p>
    );
  }
  if (!company) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("companyInformation.detail.notFound")}
      </p>
    );
  }

  const fields: Array<[string, string | null | undefined]> = [
    [t("companyInformation.fields.ntnOrCnic"), company.ntn],
    [t("businesses.fields.strn"), company.strn],
    [t("companyInformation.fields.phone"), company.companyPhoneNumber],
    [t("companyInformation.fields.province"), company.companyProvince],
    [t("companyInformation.fields.country"), company.companyCountry],
    [t("companyInformation.fields.address"), company.companyAddress],
    [t("companyInformation.fields.bankNotes"), company.bankNotes],
  ];

  return (
    // Company info as a full-width card on top, so the billings below get the
    // whole page width instead of sharing it with a sidebar.
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <Building2 className="size-6 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {company.companyName ?? t("common.status.dash")}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {company.ntn ?? t("companyInformation.detail.noNtn")}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">{company.type}</Badge>
            {company.integrationType ? (
              <Badge variant="secondary">{company.integrationType}</Badge>
            ) : null}
          </div>
        </div>

        {editCompany?.kind === "mutation" && editCompany.allowed ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => editCompany.open({ company })}
          >
            <Pencil className="size-4" />
            {t("companyInformation.edit.submit")}
          </Button>
        ) : null}
        </div>

        <div className="grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map(([label, value]) => (
            <DetailField key={label} label={label} value={value} />
          ))}
          <DetailField
            label={t("companyInformation.fields.isRegistered")}
            value={
              <DetailBoolean
                value={company.isRegistered}
                trueLabel={t("common.status.yes")}
                falseLabel={t("common.status.no")}
              />
            }
          />
        </div>
      </section>

      {/* Both scoped to this company by `billings.companyId` — the billings
          it was issued, and the backups taken of them. */}
      <Tabs defaultValue="billings" className="min-w-0">
        <TabsList>
          <TabsTrigger value="billings">
            <Receipt className="size-4" />
            {t("billings.title")}
          </TabsTrigger>
          <TabsTrigger value="backups">
            <Archive className="size-4" />
            {t("billings.backups.title")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="billings" className="mt-4 space-y-4">
          {/* Both open with this company pre-selected and locked. */}
          {createBilling?.allowed || importBillings?.allowed ? (
            <div className="flex flex-wrap justify-end gap-2">
              {importBillings?.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    importBillings.open({
                      companyId: company.id,
                      companyName: company.companyName,
                    })
                  }
                >
                  <Upload className="size-4" />
                  {t("billings.actions.import")}
                </Button>
              ) : null}
              {createBilling?.allowed ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    createBilling.open({ companyId: company.id, company })
                  }
                >
                  <Plus className="size-4" />
                  {t("billings.new")}
                </Button>
              ) : null}
            </div>
          ) : null}
          <OpsComponent store={store} name="listBillings" />
        </TabsContent>
        <TabsContent value="backups" className="mt-4">
          <OpsComponent store={store} name="listBillingBackups" />
        </TabsContent>
      </Tabs>
    </div>
  );
}
