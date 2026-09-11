import { Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

/** Row action — runs the module's (soft) delete op; the op itself confirms. */
export function DeleteRowButton({ op, id }: { op: OpView; id: string }) {
  const { t } = useI18n();
  if (op.kind !== "mutation" || !op.allowed) return null;
  return (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      disabled={op.isPending}
      onClick={() => void op.run({ id }).catch(() => {})}
    >
      <Trash2 className="size-3.5" />
      {t("common.actions.delete")}
    </Button>
  );
}
