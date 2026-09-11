import { Trash2 } from "lucide-react";
import { Switch } from "~/components/ui/switch";
import { useI18n } from "~/hooks";

/**
 * "Show deleted" switch for restorable lists — flips the list op's
 * `deleted` param, which the API turns into a soft-deleted-only view.
 */
export function TrashToggle({
  params,
  setParams,
}: {
  params: Record<string, unknown>;
  setParams: (next: Record<string, unknown>) => void;
}) {
  const { t } = useI18n();
  const checked = params.deleted === true;
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      <Switch
        checked={checked}
        onCheckedChange={(next) =>
          setParams({ ...params, page: 1, deleted: next || undefined })
        }
      />
      <Trash2 className="size-3.5" />
      {t("common.actions.showDeleted")}
    </label>
  );
}
