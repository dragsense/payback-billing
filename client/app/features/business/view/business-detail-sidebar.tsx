import {
  Building2,
  KeyRound,
  Palette,
  Pencil,
  Power,
  PowerOff,
} from "lucide-react";
import type { ReactNode } from "react";
import type { ICompanyInformation } from "@payback-billing/contracts";
import { notify } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";
import type { BusinessDetailRow } from "./types";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

/**
 * Business's own actions. Subscription actions live on the subscription card,
 * next to the data they act on.
 */
export function BusinessDetailSidebar({
  business,
  companyInformation,
  editBusiness,
  resetPassword,
  deactivate,
  activate,
  createApiKey,
  onCustomize,
  children,
}: {
  /** Opens the business's portal customization; omitted when not allowed. */
  onCustomize?: () => void;
  /** Summary panels (owner, company, features) rendered under the actions. */
  children?: ReactNode;
  business: BusinessDetailRow;
  companyInformation: ICompanyInformation | null | undefined;
  editBusiness: MutationOp;
  resetPassword: MutationOp;
  deactivate: MutationOp;
  activate: MutationOp;
  createApiKey: MutationOp;
}) {
  const { t } = useI18n();
  // Activity lives on the owner's login — `users.isActive`.
  const isActive = business.user?.isActive !== false;
  const statusOp = isActive ? deactivate : activate;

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
        <Badge
          variant={isActive ? "secondary" : "destructive"}
          className="ml-auto shrink-0"
        >
          {t(isActive ? "businesses.status.active" : "businesses.status.inactive")}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {editBusiness.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => editBusiness.open({ ...business, companyInformation })}
          >
            <Pencil className="size-3.5" />
            {t("businesses.detail.editBusiness")}
          </Button>
        ) : null}
        {resetPassword.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              resetPassword.open({
                businessId: business.id,
                email: business.user?.email,
              })
            }
          >
            <KeyRound className="size-3.5" />
            {t("businesses.resetPassword.action")}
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
                .catch((error: unknown) => {
                  // e.g. "active subscription — suspend it first"
                  if (error instanceof Error) notify.error(error.message);
                })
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
