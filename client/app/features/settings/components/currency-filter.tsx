import { useEffect } from "react";
import {
  canSetCurrencySettings,
  ESubscriptionBillingCurrency,
} from "@payback-billing/contracts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import { useCurrencySettingsState } from "../hooks/use-currency-settings";

export type CurrencyFilterProps = {
  params: Record<string, unknown>;
  setParams: (patch: Record<string, unknown>) => void;
  /** What the server applied — shown until the user picks something. */
  applied?: string;
};

/**
 * Page-header currency pick for reports that show one currency at a time. It
 * is the `currency` query param — the server does the filtering.
 */
export function CurrencyFilter({
  params,
  setParams,
  applied,
}: CurrencyFilterProps) {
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

  return (
    <Select
      value={typeof params.currency === "string" ? params.currency : (applied ?? "")}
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
  );
}
