import * as React from "react";
import { CalendarIcon, X } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "~/components/ui/button";
import { Calendar } from "~/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { cn } from "~/lib/utils";

export type DateRangeValue = { from?: Date; to?: Date };

/** Midnight today / end of today, so a preset covers whole days. */
function dayStart(offsetDays = 0): Date {
  const date = new Date();
  date.setDate(date.getDate() - offsetDays);
  date.setHours(0, 0, 0, 0);
  return date;
}

function dayEnd(offsetDays = 0): Date {
  const date = new Date();
  date.setDate(date.getDate() - offsetDays);
  date.setHours(23, 59, 59, 999);
  return date;
}

function monthsBack(months: number): Date {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  date.setHours(0, 0, 0, 0);
  return date;
}

/** The first of this month. */
function monthStart(): Date {
  const date = dayStart();
  date.setDate(1);
  return date;
}

/** The financial year in Pakistan runs July to June: the 1st of the last July. */
function financialYearStart(): Date {
  const date = monthStart();
  if (date.getMonth() < 6) date.setFullYear(date.getFullYear() - 1);
  date.setMonth(6);
  return date;
}

/**
 * The quick ranges shown beside the calendar. Everything but Yesterday ends
 * today, so picking one and picking the same span by hand agree.
 */
const RANGE_PRESETS: {
  labelKey: TranslationKey;
  range: () => DateRangeValue;
}[] = [
  { labelKey: "common.dateRange.today", range: () => ({ from: dayStart(), to: dayEnd() }) },
  {
    labelKey: "common.dateRange.yesterday",
    range: () => ({ from: dayStart(1), to: dayEnd(1) }),
  },
  {
    labelKey: "common.dateRange.last3Days",
    range: () => ({ from: dayStart(2), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.lastWeek",
    range: () => ({ from: dayStart(6), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.last15Days",
    range: () => ({ from: dayStart(14), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.lastMonth",
    range: () => ({ from: monthsBack(1), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.last3Months",
    range: () => ({ from: monthsBack(3), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.last6Months",
    range: () => ({ from: monthsBack(6), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.lastYear",
    range: () => ({ from: monthsBack(12), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.thisMonth",
    range: () => ({ from: monthStart(), to: dayEnd() }),
  },
  {
    labelKey: "common.dateRange.thisFinancialYear",
    range: () => ({ from: financialYearStart(), to: dayEnd() }),
  },
];

export type DateRangePickerProps = {
  value?: DateRangeValue | null;
  onChange: (range: DateRangeValue | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  numberOfMonths?: number;
};

/** Date-range picker with Apply/Cancel/Clear — trigger label via the user's Settings date format. */
export function DateRangePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
  numberOfMonths = 2,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  /**
   * Held as our own `DateRangeValue`: while the user is picking, only `from`
   * may be set, which react-day-picker's `DateRange` does not allow.
   */
  const [temp, setTemp] = React.useState<DateRangeValue | undefined>(
    value ?? undefined,
  );
  const { formatDate } = useDateFormat();
  const { t } = useI18n();

  React.useEffect(() => {
    if (open) setTemp(value ?? undefined);
  }, [open, value]);

  const label = React.useMemo(() => {
    if (!value?.from) return placeholder ?? t("common.actions.select");
    if (value.to && value.to.getTime() !== value.from.getTime()) {
      return `${formatDate(value.from)} – ${formatDate(value.to)}`;
    }
    return formatDate(value.from);
  }, [value, formatDate, placeholder, t]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-auto justify-between font-normal",
            !value?.from && "text-muted-foreground",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <CalendarIcon className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          {value?.from ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={t("common.actions.clear")}
              className="shrink-0 rounded-full p-0.5 hover:bg-muted"
              onClick={(e) => {
                e.stopPropagation();
                onChange(undefined);
              }}
            >
              <X className="size-3.5" />
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex flex-col sm:flex-row">
          {/* Quick ranges — applied straight away, no Apply needed. */}
          <div className="flex flex-row gap-1 overflow-x-auto border-b border-border p-2 sm:w-40 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0">
            {RANGE_PRESETS.map((preset) => (
              <Button
                key={preset.labelKey}
                type="button"
                variant="ghost"
                size="sm"
                className="shrink-0 justify-start whitespace-nowrap text-xs"
                onClick={() => {
                  const range = preset.range();
                  setTemp(range);
                  onChange(range);
                  setOpen(false);
                }}
              >
                {t(preset.labelKey)}
              </Button>
            ))}
          </div>
          <Calendar
            mode="range"
            selected={temp as DateRange | undefined}
            onSelect={setTemp}
            numberOfMonths={numberOfMonths}
            captionLayout="dropdown"
          />
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border p-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setTemp(undefined);
              onChange(undefined);
              setOpen(false);
            }}
          >
            {t("common.actions.clear")}
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
            >
              {t("common.actions.cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onChange(temp?.from ? { from: temp.from, to: temp.to } : undefined);
                setOpen(false);
              }}
            >
              {t("common.actions.apply")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
