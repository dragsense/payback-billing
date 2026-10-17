import { useEffect } from "react";
import {
  canSetCurrencySettings,
  ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
import {
  DateRangePicker,
  type DateRangeValue,
} from "~/components/form-ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useSession } from "~/features/auth";
import { useCurrencySettingsState } from "~/features/settings";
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
  const session = useSession();
  const currencySettings = useCurrencySettingsState();

  // Start on the currency chosen in Settings. Levels with no currency setting
  // of their own (staff) are left to the server's pick.
  const settingsCurrency =
    session && canSetCurrencySettings(session.user.level) && currencySettings.data
      ? currencySettings.data.defaultCurrency
      : undefined;
  useEffect(() => {
    if (settingsCurrency && typeof params.currency !== "string") {
      setParams({ ...params, currency: settingsCurrency });
    }
    // Only when Settings arrive — never overrides a pick the user has made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsCurrency]);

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
      <Select
        value={
          typeof params.currency === "string"
            ? params.currency
            : (applied?.currency ?? "")
        }
        onValueChange={(currency) => setParams({ ...params, currency })}
      >
        <SelectTrigger className="w-24" aria-label={t("common.fields.currency")}>
          <SelectValue placeholder={t("common.fields.currency")} />
        </SelectTrigger>
        <SelectContent>
          {Object.values(ESubscriptionBillingCurrency).map((code) => (
            <SelectItem key={code} value={code}>
              {code}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
