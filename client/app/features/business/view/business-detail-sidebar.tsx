import { Building2, Cable, CreditCard, KeyRound, Pencil, UserRound } from "lucide-react";
import type { ICompanyInformation } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";
import type { BusinessDetailRow } from "./types";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

export function BusinessDetailSidebar({
  business,
  companyInformation,
  editBiz,
  editOwner,
  editCompany,
  activate,
  integrate,
  createApiKey,
}: {
  business: BusinessDetailRow;
  companyInformation: ICompanyInformation | null | undefined;
  editBiz: MutationOp;
  editOwner: MutationOp;
  editCompany: MutationOp;
  activate: MutationOp;
  integrate: MutationOp;
  createApiKey: MutationOp;
}) {
  const { t } = useI18n();

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Building2 className="size-6 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">{business.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {business.subdomain ?? t("common.status.dash")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {editBiz.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => editBiz.open(business)}
          >
            <Pencil className="size-3.5" />
            {t("businesses.detail.editBusiness")}
          </Button>
        ) : null}
        {editOwner.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => editOwner.open(business)}
          >
            <UserRound className="size-3.5" />
            {t("businesses.detail.editOwner")}
          </Button>
        ) : null}
        {editCompany.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              editCompany.open({ id: business.id, companyInformation })
            }
          >
            <Pencil className="size-3.5" />
            {t("businesses.detail.editCompany")}
          </Button>
        ) : null}
      </div>

      <div className="space-y-2 border-t border-border/60 pt-4">
        {activate.allowed ? (
          <Button
            type="button"
            className="w-full"
            onClick={() => activate.open({ businessId: business.id })}
          >
            <CreditCard className="size-4" />
            {t("businesses.activate.title")}
          </Button>
        ) : null}
        {integrate.allowed ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => integrate.open({ businessId: business.id })}
          >
            <Cable className="size-4" />
            {t("businesses.detail.integrate")}
          </Button>
        ) : null}
        {createApiKey.allowed && business.userId ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => createApiKey.open({ userId: business.userId })}
          >
            <KeyRound className="size-4" />
            {t("businesses.detail.createApiKey")}
          </Button>
        ) : null}
      </div>
    </aside>
  );
}
