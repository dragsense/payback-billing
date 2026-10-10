import type { IStaff } from "@payback-billing/contracts";
import { Switch } from "~/components/ui/switch";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/**
 * Whether this staff member may use the business portal — the same switch the
 * client page has. It saves as soon as it is flipped; without the update
 * permission it is read-only.
 */
export function StaffPortalSection({
  store,
  staff,
}: {
  store: OpsStore;
  staff: IStaff;
}) {
  const { t } = useI18n();
  const update = useMaybeOp(store, "updateStaffPortal");
  const canEdit = update?.kind === "mutation" && update.allowed;
  const saving = update?.kind === "mutation" && update.isPending;

  // A row from before the column existed reads as "access on".
  const portalAccess = staff.portalAccess !== false;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("clients.portal.heading")}
      </h2>

      <label className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-sm font-medium">
            {t("staff.fields.portalAccess")}
          </span>
          <span className="block text-xs text-muted-foreground">
            {t("staff.portalAccessHint")}
          </span>
        </span>
        <Switch
          checked={portalAccess}
          disabled={!canEdit || saving}
          onCheckedChange={(next) => {
            if (update?.kind !== "mutation") return;
            void update.run({ id: staff.id, portalAccess: next }).catch(() => {});
          }}
        />
      </label>
    </section>
  );
}
