import { RotateCcw } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

/** Row action in a list's "Show deleted" view — runs the module's restore op. */
export function RestoreRowButton({ op, id }: { op: OpView; id: string }) {
  const { t } = useI18n();
  if (op.kind !== "mutation" || !op.allowed) return null;
  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={op.isPending}
        onClick={() => void op.run({ id }).catch(() => {})}
      >
        <RotateCcw className="size-3.5" />
        {t("common.actions.restore")}
      </Button>
    </div>
  );
}
