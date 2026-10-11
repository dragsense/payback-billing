import type { ReactNode } from "react";
import { KeyRound, Pencil, ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { IStaff } from "@payback-billing/contracts";
import { STAFF_PAY_TYPE_KEYS } from "../format";

/**
 * The staff member's identity and login status, the edit action, and their
 * staff details. The login itself is switched on and off from the user's own
 * page — the same arrangement as the client and business pages.
 */
export function StaffDetailSidebar({
  staff,
  onEdit,
  onAssign,
  children,
}: {
  staff: IStaff;
  /** Opens the staff edit form; omitted where editing is not allowed. */
  onEdit?: () => void;
  /** Opens one grant list on its own; omitted without the roles feature. */
  onAssign?: (section: "roles" | "permissions") => void;
  /** Further panels under the staff details — e.g. portal access. */
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const name = staff.user
    ? `${staff.user.firstName ?? ""} ${staff.user.lastName ?? ""}`.trim()
    : null;
  // Activity lives on the staff member's login — `users.isActive`.
  const isActive = staff.user?.isActive !== false;

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <UserRound className="size-6 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">
            {name || t("common.status.dash")}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {staff.user?.email ?? t("common.status.dash")}
          </p>
        </div>
        <Badge
          variant={isActive ? "secondary" : "destructive"}
          className="ml-auto shrink-0"
        >
          {t(isActive ? "clients.detail.statusActive" : "clients.detail.statusInactive")}
        </Badge>
      </div>

      {onEdit || onAssign ? (
        <div className="flex flex-wrap gap-2">
          {onEdit ? (
            <Button type="button" size="sm" variant="outline" onClick={onEdit}>
              <Pencil className="size-3.5" />
              {t("staff.edit.title")}
            </Button>
          ) : null}
          {/* Each opens the form on that one grant list and saves only it. */}
          {onAssign ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onAssign("roles")}
              >
                <ShieldCheck className="size-3.5" />
                {t("staff.assign.roles.action")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onAssign("permissions")}
              >
                <KeyRound className="size-3.5" />
                {t("staff.assign.permissions.action")}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2 border-t border-border/60 pt-4 text-sm">
        <p>
          <span className="text-muted-foreground">
            {t("staff.fields.specialization")}:{" "}
          </span>
          {staff.specialization ?? t("common.status.dash")}
        </p>
        <p>
          <span className="text-muted-foreground">
            {t("staff.fields.experience")}:{" "}
          </span>
          {staff.experience != null
            ? t("staff.yearsExperience", { count: staff.experience })
            : t("common.status.dash")}
        </p>
        {staff.payType ? (
          <p>
            <span className="text-muted-foreground">
              {t("staff.pay.payType")}:{" "}
            </span>
            {t(STAFF_PAY_TYPE_KEYS[staff.payType])}
          </p>
        ) : null}
      </div>

      {children ? (
        <div className="space-y-5 border-t border-border/60 pt-4">{children}</div>
      ) : null}
    </aside>
  );
}
