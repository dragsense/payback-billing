import {
  DateRangePicker,
  type DateRangeValue,
} from "~/components/form-ui/date-picker";
import { CurrencyFilter } from "~/features/settings";
import { useI18n } from "~/hooks";
import { toDateOnly, toDateOnlyString } from "~/lib/date-only";

export type DashboardFiltersProps = {
  params: Record<string, unknown>;
  setParams: (patch: Record<string, unknown>) => void;
  /** What the server applied — shown until the user picks something. */
  applied?: {
    currency?: string;
    dateRange?: { from: string; to: string };
  };
};

/**
 * Page-header filters for the business and staff dashboards: billing currency
 * and date range. Both are query params — the server does the filtering.
 */
export function DashboardFilters({
  params,
  setParams,
  applied,
}: DashboardFiltersProps) {
  const { t } = useI18n();

  const rangeValue: DateRangeValue = {
    from: toDateOnly(
      typeof params.from === "string" ? params.from : applied?.dateRange?.from,
    ),
    to: toDateOnly(
      typeof params.to === "string" ? params.to : applied?.dateRange?.to,
    ),
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Every amount on the page is in this currency. */}
      <CurrencyFilter
        params={params}
        setParams={setParams}
        applied={applied?.currency}
      />
      <DateRangePicker
        value={rangeValue}
        onChange={(range) =>
          setParams({
            ...params,
            from: toDateOnlyString(range?.from),
            to: toDateOnlyString(range?.to),
          })
        }
        placeholder={t("dashboard.range.label")}
      />
    </div>
  );
}
