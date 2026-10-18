import { useEffect } from "react";
import type {
  EBillingStatus,
  IBillingHistory,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  HistoryTimeline,
  MODAL_LARGE_CLASS,
  Modal,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { BILLING_STATUS_KEYS } from "../format";
import { useOp, type OpsStore } from "~/ops";

/**
 * One billing's status timeline (`getBillingHistory`), opened from a billing
 * row or the detail page. Same layout as `SubscriptionHistoryModal`.
 */
export function BillingHistoryModal({
  store,
  open,
  onClose,
  billingId,
}: {
  store: OpsStore;
  open: boolean;
  onClose: () => void;
  billingId: string | null;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const historyOp = useOp(store, "getBillingHistory");

  useEffect(() => {
    if (!open || !billingId || historyOp.kind !== "query") return;
    historyOp.setParams({ page: 1, limit: 50, billingId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, billingId]);

  if (!open || !billingId || historyOp.kind !== "query") return null;

  const page = historyOp.data as
    | IPaginatedResponse<IBillingHistory>
    | undefined;
  const rows = page?.data ?? [];

  return (
    <Modal
      open={open}
      title={t("billings.history.title")}
      description={t("billings.history.description")}
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={historyOp.isError ? t("billings.history.loadFailed") : null}
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          {t("billings.history.close")}
        </Button>
      }
    >
      <HistoryTimeline
        items={rows}
        isPending={historyOp.isPending}
        formatDate={formatDate}
        emptyText={t("billings.detail.noHistory")}
        statusLabel={(action) =>
          t(`billings.history.actions.${action}` as TranslationKey)
        }
        details={(entry) => <MetadataDetails metadata={entry.metadata} />}
      />
    </Modal>
  );
}

/** Labels for the metadata keys we write; any other key is shown by its name. */
const METADATA_LABELS: Partial<Record<string, TranslationKey>> = {
  paidAmount: "billings.history.amount",
  amount: "billings.history.amount",
  refundAmount: "billings.history.amount",
  billingPaidAmount: "billings.history.paidSoFar",
  cumulativePaidAmount: "billings.history.paidSoFar",
  totalAmount: "billings.history.invoiceTotal",
  outstanding: "billings.history.outstanding",
  status: "common.fields.status",
  method: "clientReceipts.fields.method",
  paymentMethod: "clientReceipts.fields.method",
  receiptDocNo: "billings.history.receipt",
  receiptDate: "clientReceipts.fields.receiptDate",
  chequeNo: "clientReceipts.fields.chequeNo",
  reference: "clientReceipts.fields.reference",
  billingCurrency: "common.fields.currency",
};

const STATUS_KEYS = new Set(["status", "previousStatus"]);
const METHOD_KEYS = new Set(["method", "paymentMethod"]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `billingPaidAmount` → `Billing paid amount`. */
const humanize = (key: string) => {
  const words = key.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * Everything a history line carries in its `metadata`, one row per key:
 * amounts as plain numbers, dates in the app's format, statuses and methods
 * translated. Internal ids are left out — they mean nothing to a reader.
 */
function MetadataDetails({ metadata }: { metadata?: Record<string, unknown> | null }) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  if (!metadata) return null;

  const number = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 });
  const format = (key: string, value: unknown): string | null => {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return number.format(value);
    if (typeof value === "boolean") {
      return value ? t("common.status.yes") : t("common.status.no");
    }
    if (typeof value === "string") {
      if (UUID.test(value)) return null;
      if (STATUS_KEYS.has(key) && BILLING_STATUS_KEYS[value as EBillingStatus]) {
        return t(BILLING_STATUS_KEYS[value as EBillingStatus]);
      }
      if (METHOD_KEYS.has(key)) {
        return t(`billings.paymentMethods.${value}` as TranslationKey);
      }
      if (ISO_DATE.test(value)) return formatDate(value);
      return value;
    }
    if (Array.isArray(value)) {
      const parts = value.map((item) => format(key, item)).filter(Boolean);
      return parts.length ? parts.join(", ") : null;
    }
    if (typeof value === "object") {
      const parts = Object.entries(value as Record<string, unknown>)
        .map(([k, v]) => {
          const shown = format(k, v);
          return shown ? `${humanize(k)}: ${shown}` : null;
        })
        .filter(Boolean);
      return parts.length ? parts.join(" · ") : null;
    }
    return String(value);
  };

  const rows = Object.entries(metadata)
    .filter(([key]) => !/Id$/.test(key))
    .map(([key, value]) => {
      const label = METADATA_LABELS[key];
      return [label ? t(label) : humanize(key), format(key, value)] as const;
    })
    .filter(([, value]) => value);
  if (rows.length === 0) return null;

  return (
    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="break-words text-foreground/80">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
