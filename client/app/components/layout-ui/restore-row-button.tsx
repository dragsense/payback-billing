import { RotateCcw } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { RowActionProps } from "./delete-row-button";

/** Row action in a list's "Show deleted" view — runs the module's restore op. */
export function RestoreRowButton({
  op,
  id,
  vars,
  iconOnly = false,
  className,
}: RowActionProps) {
  const { t } = useI18n();
  if (op.kind !== "mutation" || !op.allowed) return null;
  const label = t("common.actions.restore");

  const button = (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "outline"}
      size={iconOnly ? "icon" : "sm"}
      className={className}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      disabled={op.isPending}
      onClick={() => void op.run({ ...vars, id }).catch(() => {})}
    >
      <RotateCcw className="size-3.5" />
      {iconOnly ? null : label}
    </Button>
  );

  return iconOnly ? button : <div className="flex justify-end">{button}</div>;
}
