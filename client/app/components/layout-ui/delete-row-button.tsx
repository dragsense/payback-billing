import { Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

export type RowActionProps = {
  op: OpView;
  id: string;
  /**
   * Extra variables the op needs beside the id — a lookup's catalogue, say.
   * Merged under `id`, so it can never overwrite it.
   */
  vars?: Record<string, unknown>;
  /** Icon-only, for dense cards and table rows. */
  iconOnly?: boolean;
  className?: string;
};

/** Row action — runs the module's (soft) delete op; the op itself confirms. */
export function DeleteRowButton({
  op,
  id,
  vars,
  iconOnly = false,
  className,
}: RowActionProps) {
  const { t } = useI18n();
  if (op.kind !== "mutation" || !op.allowed) return null;
  const label = t("common.actions.delete");
  return (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "destructive"}
      size={iconOnly ? "icon" : "sm"}
      className={className}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      disabled={op.isPending}
      onClick={() => void op.run({ ...vars, id }).catch(() => {})}
    >
      <Trash2 className="size-3.5" />
      {iconOnly ? null : label}
    </Button>
  );
}
