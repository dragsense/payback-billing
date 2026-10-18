import {
  Building2,
  LogIn,
  Palette,
  Pencil,
  Power,
  PowerOff,
} from "lucide-react";
import type { ReactNode } from "react";
import type { IBusiness, ICompany } from "@payback-billing/contracts";
import { CopyField } from "~/components/credential-modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

/**
 * Business's own actions. Subscription actions live on the subscription card,
 * next to the data they act on.
 */
export function BusinessDetailSidebar({
  business,
  companyInformation,
  editBusiness,
  deactivate,
  activate,
  impersonate,
  onCustomize,
  children,
}: {
  /** Opens the business's portal customization; omitted when not allowed. */
  onCustomize?: () => void;
  /** The section nav and any summary panels, rendered under the actions. */
  children?: ReactNode;
  business: IBusiness;
  companyInformation: ICompany | null | undefined;
  editBusiness: MutationOp;
  deactivate: MutationOp;
  activate: MutationOp;
  /** "Open business" as its admin — the list row's action, here too. */
  impersonate?: MutationOp;
}) {
  const { t } = useI18n();
  // Activity lives on the owner's login — `users.isActive`.
  const isActive = business.user?.isActive !== false;
  const statusOp = isActive ? deactivate : activate;

  return (
    <aside className="space-y-4 self-start rounded-xl border border-border/70 bg-muted/20 p-4 lg:sticky lg:top-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Building2 className="size-6 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">{business.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {business.domain ?? t("common.status.dash")}
          </p>
        </div>
        <Badge
          variant={isActive ? "secondary" : "destructive"}
          className="ml-auto shrink-0"
        >
          {t(isActive ? "businesses.status.active" : "businesses.status.inactive")}
        </Badge>
      </div>

      {business.tenantId ? (
        <CopyField
          label={t("businesses.detail.tenantId")}
          value={business.tenantId}
          mono
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        {editBusiness.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              editBusiness.open({ ...business, company: companyInformation })
            }
          >
            <Pencil className="size-3.5" />
            {t("businesses.detail.editBusiness")}
          </Button>
        ) : null}
        {statusOp.allowed ? (
          <Button
            type="button"
            size="sm"
            variant={isActive ? "destructive" : "outline"}
            disabled={statusOp.isPending}
            onClick={() =>
              void statusOp
                .run({ id: business.id })
                .catch(() => {})
            }
          >
            {isActive ? (
              <PowerOff className="size-3.5" />
            ) : (
              <Power className="size-3.5" />
            )}
            {t(
              isActive
                ? "businesses.deactivate.action"
                : "businesses.activate.action",
            )}
          </Button>
        ) : null}
      </div>

      <div className="space-y-2 border-t border-border/60 pt-4">
        {impersonate?.allowed ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={impersonate.isPending}
            onClick={() =>
              void impersonate.run({ businessId: business.id }).catch(() => {})
            }
          >
            <LogIn className="size-4" />
            {t("businesses.impersonate.action")}
          </Button>
        ) : null}
        {onCustomize ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={onCustomize}
          >
            <Palette className="size-4" />
            {t("businesses.detail.customization")}
          </Button>
        ) : null}
      </div>

      {children ? (
        <div className="space-y-5 border-t border-border/60 pt-4">{children}</div>
      ) : null}
    </aside>
  );
}
