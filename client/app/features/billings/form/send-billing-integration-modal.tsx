import { useEffect, useState } from "react";
import { CheckIcon } from "lucide-react";
import {
  EIntegrationSubmissionStatus,
  type EIntegrationType,
  type IBilling,
  type IBillingIntegrationOption,
  type TSendBillingIntegrationResponse,
} from "@payback-billing/contracts";
import { celebrate } from "~/components/layout-ui/celebration";
import { Modal } from "~/components/layout-ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useOp, type MutationOpComponentProps } from "~/ops";
import {
  TaxFilingRatesInput,
  toTaxFilingRates,
  type TaxFilingRateDrafts,
} from "./tax-filing-rates";

/** The options come from this module's own `getBillingIntegrations` op. */
const OPTIONS_OP = "getBillingIntegrations";

type SendPayload = Partial<IBilling> & { id: string };

const STATUS_VARIANT = {
  [EIntegrationSubmissionStatus.SUBMITTED]: "success",
  [EIntegrationSubmissionStatus.SKIPPED]: "warning",
  [EIntegrationSubmissionStatus.FAILED]: "destructive",
} as const;

/**
 * Send a billing to a tax authority. Lists what the business's active plan
 * allows and it has enabled; the server re-checks both before submitting.
 */
export function SendBillingIntegrationModal(props: MutationOpComponentProps) {
  const { isOpen, payload } = props;
  const row = (payload ?? {}) as SendPayload;
  if (!isOpen || !row.id) return null;
  return <SendForm {...props} billing={row} />;
}

function SendForm({
  store,
  submit,
  close,
  isPending,
  isError,
  error,
  billing,
}: MutationOpComponentProps & { billing: SendPayload }) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const optionsOp = useOp(store, OPTIONS_OP);
  const [selected, setSelected] = useState<EIntegrationType | null>(null);
  const [result, setResult] = useState<TSendBillingIntegrationResponse | null>(
    null,
  );
  const [rateDrafts, setRateDrafts] = useState<TaxFilingRateDrafts>({});

  useEffect(() => {
    if (optionsOp.kind === "query") optionsOp.setParams({ billingId: billing.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billing.id]);

  const options =
    optionsOp.kind === "query"
      ? ((optionsOp.data as IBillingIntegrationOption[] | undefined) ?? [])
      : [];
  const loading = optionsOp.kind === "query" && optionsOp.isPending;
  const loadError =
    optionsOp.kind === "query" && optionsOp.isError
      ? optionsOp.error?.message ?? t("billings.integrations.loadFailed")
      : null;

  // Default to the first option not yet submitted.
  useEffect(() => {
    if (selected) return;
    const first = options.find(
      (o) => o.status !== EIntegrationSubmissionStatus.SUBMITTED,
    );
    if (first) setSelected(first.type);
  }, [options, selected]);

  // Each authority starts on the rate saved on its filing.
  const optionsData = optionsOp.kind === "query" ? optionsOp.data : undefined;
  useEffect(() => {
    setRateDrafts(
      Object.fromEntries(
        options.map((option) => [option.type, option.conversionRate]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsData]);

  const chosen = options.find((o) => o.type === selected);
  const alreadySent = chosen?.status === EIntegrationSubmissionStatus.SUBMITTED;
  // Filed in another currency than the billing: the rate is confirmed here.
  const rateAuthorities =
    chosen && billing.billingCurrency && chosen.currency !== billing.billingCurrency
      ? [chosen]
      : [];
  const rates = toTaxFilingRates(rateAuthorities, rateDrafts);

  const send = async () => {
    if (!selected) return;
    setResult(null);
    const response = (await submit({
      id: billing.id,
      type: selected,
      ...(rates?.[0] ? { conversionRate: rates[0].conversionRate } : {}),
    })) as TSendBillingIntegrationResponse;
    setResult(response);
    // Accepted by the authority — the same send-off a billing paid in full gets.
    if (response.status === EIntegrationSubmissionStatus.SUBMITTED) {
      celebrate({
        title: t("billings.integrations.celebrate.title", { type: selected }),
        description: billing.title
          ? t("billings.integrations.celebrate.description", {
              title: billing.title,
            })
          : undefined,
      });
    }
  };

  return (
    <Modal
      open
      title={t("billings.integrations.title")}
      description={billing.title ?? t("billings.integrations.description")}
      onClose={close}
      error={
        loadError ??
        (isError
          ? error instanceof Error
            ? error.message
            : t("billings.integrations.failed")
          : null)
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.close")}
          </Button>
          <Button
            type="button"
            disabled={!selected || alreadySent || isPending || !rates}
            onClick={() => void send().catch(() => {})}
          >
            {isPending
              ? t("billings.integrations.sending")
              : t("billings.integrations.send")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {loading ? (
          <p className="text-sm text-muted-foreground">
            {t("billings.integrations.loading")}
          </p>
        ) : options.length === 0 && !loadError ? (
          <p className="text-sm text-muted-foreground">
            {t("billings.integrations.none")}
          </p>
        ) : (
          options.map((option) => {
            const isSelected = option.type === selected;
            return (
              <button
                key={option.type}
                type="button"
                onClick={() => setSelected(option.type)}
                aria-pressed={isSelected}
                className={cn(
                  "grid gap-1 rounded-lg border p-3 text-left transition-colors",
                  "hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  isSelected && "border-primary bg-primary/5 ring-1 ring-primary",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{option.type}</span>
                  <span className="flex items-center gap-2">
                    {option.status ? (
                      <Badge variant={STATUS_VARIANT[option.status]}>
                        {t(`billings.integrations.status.${option.status}`)}
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        {t("billings.integrations.status.NOT_SENT")}
                      </Badge>
                    )}
                    {isSelected ? (
                      <CheckIcon className="size-4 text-primary" />
                    ) : null}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {[option.companyName, option.ntn && `NTN ${option.ntn}`]
                    .filter(Boolean)
                    .join(" · ") || t("common.status.dash")}
                </span>
                {option.submittedAt ? (
                  <span className="text-xs text-muted-foreground">
                    {t("billings.integrations.submittedAt")}:{" "}
                    {formatDate(option.submittedAt)}
                    {option.invoices?.length
                      ? ` · ${option.invoices.join(", ")}`
                      : ""}
                  </span>
                ) : null}
              </button>
            );
          })
        )}

        {rateAuthorities.length && !alreadySent ? (
          <div className="grid gap-2 rounded-lg border border-border/70 p-3">
            <TaxFilingRatesInput
              authorities={rateAuthorities}
              billingCurrency={billing.billingCurrency ?? ""}
              value={rateDrafts}
              onChange={setRateDrafts}
              disabled={isPending}
            />
            <p className="text-xs text-muted-foreground">
              {t("billings.taxRates.sendNote")}
            </p>
          </div>
        ) : null}

        {result ? (
          <p
            className={cn(
              "rounded-md border p-3 text-sm",
              result.status === EIntegrationSubmissionStatus.SUBMITTED
                ? "border-emerald-500/40 text-emerald-600"
                : "border-destructive/40 text-destructive",
            )}
          >
            {result.message}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
