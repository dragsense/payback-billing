import { BASE_CURRENCY, type ILandedCost } from "@payback-billing/contracts";
import { DetailField, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { isLandedCost } from "../form/landed-cost-form-modal";
import { LandedCostStatusBadge } from "./landed-cost-status-badge";

/**
 * One landed cost, read-only: its charges and — once posted — what each
 * received line was given of them, and how much of that reached stock cost.
 */
export function LandedCostView({
  data,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  if (!isOpen) return null;

  // The row the list opened it with, until the full document arrives.
  const opened = isLandedCost(payload) ? payload : null;
  const loaded = isLandedCost(data) ? data : null;
  const doc: ILandedCost | null =
    loaded && (!opened || loaded.id === opened.id) ? loaded : opened;
  if (!doc) return null;
  const full = loaded?.id === doc.id ? loaded : null;

  return (
    <Modal
      open={isOpen}
      title={t("landedCosts.view.title", { number: doc.documentNo })}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("landedCosts.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <DetailField
            label={t("landedCosts.fields.target")}
            value={doc.goodsReceipt?.documentNo ?? doc.purchase?.documentNo}
          />
          <DetailField
            label={t("landedCosts.fields.costDate")}
            value={formatDate(doc.costDate)}
          />
          <DetailField
            label={t("landedCosts.fields.method")}
            value={t(`landedCosts.methods.${doc.method}`)}
          />
          <DetailField
            label={t("landedCosts.fields.status")}
            value={<LandedCostStatusBadge status={doc.status} />}
          />
          <DetailField
            label={t("landedCosts.fields.total")}
            value={<Money value={doc.totalAmount} currency={doc.currency} />}
          />
        </div>
        {doc.notes ? (
          <DetailField label={t("landedCosts.fields.notes")} value={doc.notes} />
        ) : null}
        {doc.cancelReason ? (
          <DetailField
            label={t("landedCosts.view.cancelReason")}
            value={doc.cancelReason}
          />
        ) : null}

        {full ? (
          <>
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {(full.charges ?? []).map((charge) => (
                <div key={charge.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {t(`landedCosts.chargeTypes.${charge.type}`)}
                    </p>
                    {charge.description ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {charge.description}
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    <Money value={charge.amount} currency={doc.currency} />
                  </span>
                </div>
              ))}
            </div>

            {full.allocations?.length ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("landedCosts.view.allocations")}
                </p>
                <div className="divide-y divide-border/70 rounded-xl border border-border/70">
                  {full.allocations.map((allocation) => (
                    <div
                      key={allocation.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {allocation.product?.name ?? allocation.productId}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {`${allocation.quantity} ${allocation.product?.unit ?? ""}`.trim()}
                          {allocation.capitalisedAmount <
                          allocation.allocatedAmount ? (
                            <>
                              {" · "}
                              {t("landedCosts.view.capitalised")}{" "}
                              <Money
                                value={allocation.capitalisedAmount}
                                currency={BASE_CURRENCY}
                              />
                            </>
                          ) : null}
                        </p>
                      </div>
                      {/* Shares are in the currency stock is valued in. */}
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        <Money
                          value={allocation.allocatedAmount}
                          currency={BASE_CURRENCY}
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending ? t("common.status.loading") : null}
          </p>
        )}
      </div>
    </Modal>
  );
}
