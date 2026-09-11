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
import { cn } from "~/lib/utils";

export type DateRangeValue = { from?: Date; to?: Date };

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
        <Calendar
          mode="range"
          selected={temp as DateRange | undefined}
          onSelect={setTemp}
          numberOfMonths={numberOfMonths}
          captionLayout="dropdown"
        />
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
