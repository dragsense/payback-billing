import { useEffect, useState } from "react";
import { CheckIcon } from "lucide-react";
import {
  EIntegrationEnvironment,
  EIntegrationSendAction,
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

/** The sandbox account's result read in the same shape as the live one's. */
const resultFor = (
  option: IBillingIntegrationOption,
  environment: EIntegrationEnvironment,
) =>
  environment === EIntegrationEnvironment.SANDBOX
    ? {
        status: option.sandboxStatus,
        submittedAt: option.sandboxSubmittedAt,
        invoices: option.sandboxInvoices,
      }
    : {
        status: option.status,
        submittedAt: option.submittedAt,
        invoices: option.invoices,
      };

/**
 * Send a billing to a tax authority — to its sandbox account to try the invoice
 * out, or to production to file it. Lists what the business's active plan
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
  const [environment, setEnvironment] = useState<EIntegrationEnvironment>(
    EIntegrationEnvironment.PRODUCTION,
  );
  const isSandbox = environment === EIntegrationEnvironment.SANDBOX;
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

  // An authority already filed in production has nothing left to try in the
  // sandbox, so it is not offered there (the server refuses it as well).
  const shown = isSandbox
    ? options.filter((o) => o.status !== EIntegrationSubmissionStatus.SUBMITTED)
    : options;

  // Default to the first option not yet submitted.
  useEffect(() => {
    if (selected) return;
    const first = shown.find(
      (o) => o.status !== EIntegrationSubmissionStatus.SUBMITTED,
    );
    if (first) setSelected(first.type);
  }, [shown, selected]);

  // Each authority starts on the rate saved on its filing for the chosen
  // account — the sandbox never borrows the production rate, or the reverse.
  const optionsData = optionsOp.kind === "query" ? optionsOp.data : undefined;
  useEffect(() => {
    setRateDrafts(
      Object.fromEntries(
        options.map((option) => [
          option.type,
          isSandbox ? option.sandboxConversionRate : option.conversionRate,
        ]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsData, isSandbox]);

  const chosen = shown.find((o) => o.type === selected);
  // A live filing is final. The sandbox takes the same invoice once: sent and
  // still verified means nothing changed since — an edit resets it.
  const alreadySent = isSandbox
    ? chosen?.sandboxStatus === EIntegrationSubmissionStatus.SUBMITTED &&
      Boolean(chosen.sandboxVerified)
    : chosen?.status === EIntegrationSubmissionStatus.SUBMITTED;
  // Filed in another currency than the billing: the rate is confirmed here.
  const rateAuthorities =
    chosen && billing.billingCurrency && chosen.currency !== billing.billingCurrency
      ? [chosen]
      : [];
  const rates = toTaxFilingRates(rateAuthorities, rateDrafts);

  const send = async (action: EIntegrationSendAction) => {
    if (!selected) return;
    setResult(null);
    const response = (await submit({
      id: billing.id,
      type: selected,
      environment,
      action,
      ...(rates?.[0] ? { conversionRate: rates[0].conversionRate } : {}),
    })) as TSendBillingIntegrationResponse;
    setResult(response);
    // Filed for real — the same send-off a billing paid in full gets.
    if (!isSandbox && response.status === EIntegrationSubmissionStatus.SUBMITTED) {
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
          {/* Only the sandbox can check without filing; the server refuses
              it for an authority that offers no check. */}
          {isSandbox ? (
            <Button
              type="button"
              variant="outline"
              disabled={!chosen || isPending || !rates}
              onClick={() =>
                void send(EIntegrationSendAction.VERIFY).catch(() => {})
              }
            >
              {t("billings.integrations.verifyOnly")}
            </Button>
          ) : null}
          <Button
            type="button"
            disabled={!chosen || alreadySent || isPending || !rates}
            onClick={() =>
              void send(EIntegrationSendAction.SUBMIT).catch(() => {})
            }
          >
            {isPending
              ? t("billings.integrations.sending")
              : t("billings.integrations.send")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">
            {t("billings.integrations.environment.label")}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[
              EIntegrationEnvironment.PRODUCTION,
              EIntegrationEnvironment.SANDBOX,
            ].map((value) => (
              <Button
                key={value}
                type="button"
                variant={environment === value ? "default" : "outline"}
                aria-pressed={environment === value}
                onClick={() => {
                  setEnvironment(value);
                  // The list may differ per account; pick again from it.
                  setSelected(null);
                  setResult(null);
                }}
              >
                {t(`billings.integrations.environment.${value}`)}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              isSandbox
                ? "billings.integrations.environment.sandboxHint"
                : "billings.integrations.environment.productionHint",
            )}
          </p>
        </div>


        {loading ? (
          <p className="text-sm text-muted-foreground">
            {t("billings.integrations.loading")}
          </p>
        ) : shown.length === 0 && !loadError ? (
          <p className="text-sm text-muted-foreground">
            {t(
              options.length
                ? "billings.integrations.allFiled"
                : "billings.integrations.none",
            )}
          </p>
        ) : (
          shown.map((option) => {
            const isSelected = option.type === selected;
            const sent = resultFor(option, environment);
            // Everything about sending to this authority sits in its own card:
            // its verified state, its rate and the last result.
            // Verified shows as the badge above; only a missing check is said here.
            const showVerified =
              isSelected &&
              !isSandbox &&
              option.canVerify &&
              !option.sandboxVerified &&
              !alreadySent;
            const showRate =
              isSelected && rateAuthorities.length > 0 && !alreadySent;
            const showResendHint = isSelected && isSandbox && alreadySent;
            return (
              <div
                key={option.type}
                className={cn(
                  "grid rounded-lg border transition-colors",
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:border-primary/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!isSelected) setResult(null);
                    setSelected(option.type);
                  }}
                  aria-pressed={isSelected}
                  className="grid gap-1 rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{option.type}</span>
                    <span className="flex items-center gap-2">
                      {sent.status ? (
                        <Badge variant={STATUS_VARIANT[sent.status]}>
                          {t(`billings.integrations.status.${sent.status}`)}
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          {t("billings.integrations.status.NOT_SENT")}
                        </Badge>
                      )}
                      {/* Verified in the sandbox — shown on both tabs. */}
                      {option.sandboxVerified ? (
                        <Badge variant="success">
                          {t("billings.integrations.verified")}
                        </Badge>
                      ) : null}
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
                  {sent.submittedAt ? (
                    <span className="text-xs text-muted-foreground">
                      {t("billings.integrations.submittedAt")}:{" "}
                      {formatDate(sent.submittedAt)}
                      {sent.invoices?.length
                        ? ` · ${sent.invoices.join(", ")}`
                        : ""}
                    </span>
                  ) : null}
                </button>

                {showVerified ||
                showRate ||
                showResendHint ||
                (isSelected && result) ? (
                  <div className="grid gap-2 border-t border-primary/20 p-3">
                    {showResendHint ? (
                      <p className="text-xs text-muted-foreground">
                        {t("billings.integrations.sandboxResend", {
                          type: option.type,
                        })}
                      </p>
                    ) : null}
                    {/* Production may still be sent unverified — this only says so. */}
                    {showVerified ? (
                      <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                        {t("billings.integrations.notVerified", {
                          type: option.type,
                        })}
                      </p>
                    ) : null}

                    {showRate ? (
                      <div className="grid gap-2">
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

                    {isSelected && result ? (
                      <p
                        className={cn(
                          "rounded-md border p-2.5 text-sm",
                          result.status ===
                            EIntegrationSubmissionStatus.SUBMITTED ||
                            result.verified
                            ? "border-emerald-500/40 text-emerald-600"
                            : "border-destructive/40 text-destructive",
                        )}
                      >
                        {result.message}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
