import { useMemo } from "react";
import { useI18n } from "~/hooks";
import { formatDate, formatDateTime, formatTime } from "~/lib/date-format";
import { useSettings } from "./use-settings";

/**
 * Date/time rendering bound to the signed-in user's `time` preferences
 * (dateFormat/timeFormat/timezone) — use this instead of raw `toLocaleDateString()`
 * anywhere a date is displayed, so it reflects Settings rather than just UI language.
 */
export function useDateFormat() {
  const { time } = useSettings();
  const { intlLocale } = useI18n();

  return useMemo(
    () => ({
      formatDate: (value: Parameters<typeof formatDate>[0]) =>
        formatDate(value, time, intlLocale),
      formatTime: (value: Parameters<typeof formatTime>[0]) =>
        formatTime(value, time, intlLocale),
      formatDateTime: (value: Parameters<typeof formatDateTime>[0]) =>
        formatDateTime(value, time, intlLocale),
    }),
    [time, intlLocale],
  );
}
