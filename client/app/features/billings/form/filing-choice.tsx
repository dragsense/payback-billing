import type {
  EIntegrationType,
  IBillingIntegrationOption,
} from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { billingsService } from "../api";
import { billingKeys } from "../query-keys";

/** Tax authorities the business can file with (active plan ∩ enabled integrations). */
export function useEnabledIntegrations(enabled: boolean) {
  const query = useApiQueryKeyed(
    billingKeys.enabledIntegrations(),
    () => billingsService.listEnabledIntegrations(),
    { enabled, staleTime: 60_000 },
  );
  return { options: query.data ?? [], loading: enabled && query.isPending };
}

/**
 * "File with": tick any of the tax authorities the seller has enabled, or
 * none. Shared by the billing form, the Excel import and the client
 * subscription plan. The buyer's own authority is only marked, never assumed —
 * the user decides where the invoice goes.
 */
export function FilingChoice({
  options,
  loading,
  value,
  onChange,
  buyerAuthority = null,
  noneHint,
  className,
}: {
  options: IBillingIntegrationOption[];
  loading: boolean;
  value: EIntegrationType[];
  onChange: (value: EIntegrationType[]) => void;
  buyerAuthority?: EIntegrationType | null;
  /** What ticking nothing means here; defaults to the single-billing wording. */
  noneHint?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const choices = options.map((option) => ({
    type: option.type,
    detail:
      [option.companyName, option.ntn && `NTN ${option.ntn}`]
        .filter(Boolean)
        .join(" · ") || t("common.status.dash"),
  }));

  return (
    <fieldset className={cn("space-y-2", className)}>
      <legend className="text-sm font-medium">
        {t("billings.create.filing.title")}
      </legend>
      {loading ? (
        <p className="text-xs text-muted-foreground">
          {t("billings.integrations.loading")}
        </p>
      ) : options.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {t("billings.create.filing.noneEnabled")}
        </p>
      ) : (
        <>
        <div className="grid gap-2 sm:grid-cols-3">
          {choices.map((choice) => {
            const selected = value.includes(choice.type);
            return (
              <label
                key={choice.type}
                className={cn(
                  "flex cursor-pointer items-start gap-2 rounded-lg border p-3 transition-colors hover:border-primary/60",
                  "has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  selected && "border-primary bg-primary/5 ring-1 ring-primary",
                )}
              >
                <input
                  type="checkbox"
                  name="integrationTypes"
                  className="mt-1 accent-primary"
                  checked={selected}
                  onChange={() =>
                    onChange(
                      selected
                        ? value.filter((type) => type !== choice.type)
                        : [...value, choice.type],
                    )
                  }
                />
                <span className="grid min-w-0 gap-0.5">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {choice.type}
                    {choice.type === buyerAuthority ? (
                      <Badge variant="outline">
                        {t("billings.create.filing.buyerAuthority")}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {choice.detail}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {value.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {noneHint ?? t("billings.create.filing.noneHint")}
          </p>
        ) : null}
        </>
      )}
    </fieldset>
  );
}
