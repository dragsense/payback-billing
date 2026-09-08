import * as React from "react";
import { CalendarIcon, X } from "lucide-react";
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

export type DatePickerProps = {
  value?: Date | null;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  fromDate?: Date;
  toDate?: Date;
  showClear?: boolean;
};

/** Single-date picker — trigger label rendered via the user's Settings date format. */
export function DatePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
  fromDate,
  toDate,
  showClear = true,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const { formatDate } = useDateFormat();
  const { t } = useI18n();
  const label = value ? formatDate(value) : (placeholder ?? t("common.actions.select"));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-full justify-between font-normal",
            !value && "text-muted-foreground",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <CalendarIcon className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          {showClear && value ? (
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
          mode="single"
          selected={value ?? undefined}
          onSelect={(date) => {
            onChange(date);
            setOpen(false);
          }}
          captionLayout="dropdown"
          disabled={(date) => {
            if (fromDate && date < fromDate) return true;
            if (toDate && date > toDate) return true;
            return false;
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
