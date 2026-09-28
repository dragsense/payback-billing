import { Pencil } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

export type EditRowButtonProps = {
  op: OpView;
  /**
   * The payload the op's form opens with — usually `{ row }`, plus whatever
   * scopes it (a lookup's catalogue).
   */
  payload?: unknown;
  iconOnly?: boolean;
  className?: string;
};

/**
 * Row action — opens the module's edit op. Unlike delete and restore this
 * `open`s a form rather than running the mutation, so the op supplies the modal
 * and this only has to hand it the row.
 */
export function EditRowButton({
  op,
  payload,
  iconOnly = false,
  className,
}: EditRowButtonProps) {
  const { t } = useI18n();
  if (op.kind !== "mutation" || !op.allowed) return null;
  const label = t("common.actions.edit");
  return (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "outline"}
      size={iconOnly ? "icon" : "sm"}
      className={className}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      onClick={() => op.open(payload)}
    >
      <Pencil className="size-3.5" />
      {iconOnly ? null : label}
    </Button>
  );
}
