import type { IClient } from "@payback-billing/contracts";
import { Switch } from "~/components/ui/switch";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/**
 * What this client may do in the business portal: whether they may use it at
 * all, and — only then — whether they may cancel their own subscription. Each
 * switch saves on its own; without the update permission both are read-only.
 */
export function ClientPortalSection({
  store,
  client,
}: {
  store: OpsStore;
  client: IClient;
}) {
  const { t } = useI18n();
  const update = useMaybeOp(store, "updateClientPortal");
  const canEdit = update?.kind === "mutation" && update.allowed;
  const saving = update?.kind === "mutation" && update.isPending;

  // Rows from before the columns existed read as "access on, cancel off".
  const portalAccess = client.portalAccess !== false;
  const canCancel = portalAccess && client.canCancelSubscription === true;

  const save = (patch: {
    portalAccess?: boolean;
    canCancelSubscription?: boolean;
  }) => {
    if (update?.kind !== "mutation") return;
    void update.run({ id: client.id, ...patch }).catch(() => {});
  };

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("clients.portal.heading")}
      </h2>

      <label className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-sm font-medium">
            {t("clients.fields.portalAccess")}
          </span>
          <span className="block text-xs text-muted-foreground">
            {t("clients.portal.accessHint")}
          </span>
        </span>
        <Switch
          checked={portalAccess}
          disabled={!canEdit || saving}
          onCheckedChange={(next) => save({ portalAccess: next })}
        />
      </label>

      {/* Only with portal access — without it there is no portal to cancel from. */}
      {portalAccess ? (
        <label className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-sm font-medium">
              {t("clients.fields.canCancelSubscription")}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t("clients.portal.cancelHint")}
            </span>
          </span>
          <Switch
            checked={canCancel}
            disabled={!canEdit || saving}
            onCheckedChange={(next) => save({ canCancelSubscription: next })}
          />
        </label>
      ) : null}
    </section>
  );
}
