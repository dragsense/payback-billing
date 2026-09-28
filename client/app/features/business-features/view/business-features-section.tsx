import { Pencil } from "lucide-react";
import { useEffect } from "react";
import type { IBusinessFeatures } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useMaybeOp, useOp, type OpsStore } from "~/ops";

/**
 * What a business may do on top of its plan, with its own edit action.
 *
 * Reads its own op, so a host only has to say which business — the same shape
 * as the owner and company panels.
 */
export function BusinessFeaturesSection({
  store,
  businessId,
  title,
}: {
  store: OpsStore;
  businessId: string;
  title: string;
}) {
  const { t } = useI18n();
  const featuresOp = useOp(store, "getBusinessFeatures");
  const editOp = useMaybeOp(store, "updateBusinessFeatures");

  useEffect(() => {
    if (featuresOp.kind === "query") featuresOp.setParams({ businessId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  const features =
    featuresOp.kind === "query"
      ? (featuresOp.data as IBusinessFeatures | null | undefined)
      : undefined;

  const chips = (
    items: readonly string[] | undefined,
    variant: "secondary" | "destructive",
  ) =>
    items && items.length > 0 ? (
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge key={item} variant={variant}>
            {item}
          </Badge>
        ))}
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">{t("common.status.none")}</p>
    );

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </h2>
        {editOp?.kind === "mutation" && editOp.allowed ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => editOp.open({ businessId, features })}
          >
            <Pencil className="size-3.5" />
            {t("common.actions.edit")}
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 rounded-xl border border-border/70 bg-background p-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium">
            {t("businesses.fields.includeFeatures")}
          </p>
          {chips(features?.includeFeatures, "secondary")}
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-medium">
            {t("businesses.fields.excludeFeatures")}
          </p>
          {chips(features?.excludeFeatures, "destructive")}
        </div>
      </div>
    </section>
  );
}
