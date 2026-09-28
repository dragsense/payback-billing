import { UserRound } from "lucide-react";
import { useI18n } from "~/hooks";
import type { IStaff } from "@payback-billing/contracts";

export function StaffDetailSidebar({ staff }: { staff: IStaff }) {
  const { t } = useI18n();
  const name = staff.user
    ? `${staff.user.firstName ?? ""} ${staff.user.lastName ?? ""}`.trim()
    : null;

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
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
      </div>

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
      </div>
    </aside>
  );
}
