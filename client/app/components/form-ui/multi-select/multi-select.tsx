import { ChevronDownIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "~/components/ui/badge";
import { Checkbox } from "~/components/ui/checkbox";
import { Input } from "~/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";

export type MultiSelectOption = {
  label: string;
  value: string;
  /** Secondary line, e.g. the permission code. */
  hint?: string;
};

export type MultiSelectProps = {
  id?: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  loading?: boolean;
  invalid?: boolean;
  /** Badges shown in the trigger before collapsing into "+N". */
  maxBadges?: number;
  className?: string;
};

/** Searchable checkbox dropdown for picking many values (roles, permissions…). */
export function MultiSelect({
  id,
  options,
  value,
  onChange,
  placeholder,
  emptyText,
  disabled,
  loading,
  invalid,
  maxBadges = 3,
  className,
}: MultiSelectProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = useMemo(() => new Set(value), [value]);

  const labelFor = useMemo(() => {
    const map = new Map(options.map((option) => [option.value, option.label]));
    return (v: string) => map.get(v) ?? v;
  }, [options]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(term) ||
        option.hint?.toLowerCase().includes(term),
    );
  }, [options, search]);

  const toggle = (v: string, checked: boolean) =>
    onChange(checked ? [...value, v] : value.filter((item) => item !== v));

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((option) => selected.has(option.value));

  const toggleAllFiltered = () => {
    const ids = filtered.map((option) => option.value);
    onChange(
      allFilteredSelected
        ? value.filter((v) => !ids.includes(v))
        : [...new Set([...value, ...ids])],
    );
  };

  const shown = value.slice(0, maxBadges);
  const hidden = value.length - shown.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-expanded={open}
          className={cn(
            "flex min-h-8 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-1 pr-2 pl-2.5 text-left text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50",
            className,
          )}
        >
          <span className="flex flex-1 flex-wrap items-center gap-1">
            {value.length === 0 ? (
              <span className="text-muted-foreground">
                {placeholder ?? t("common.actions.select")}
              </span>
            ) : (
              <>
                {shown.map((v) => (
                  <Badge key={v} variant="secondary" className="gap-1">
                    {labelFor(v)}
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={t("common.actions.clear")}
                      className="cursor-pointer opacity-60 hover:opacity-100"
                      onPointerDown={(e) => {
                        // Keep the popover closed — this only removes the chip.
                        e.preventDefault();
                        e.stopPropagation();
                        if (!disabled) toggle(v, false);
                      }}
                    >
                      <XIcon className="size-3" />
                    </span>
                  </Badge>
                ))}
                {hidden > 0 ? (
                  <Badge variant="outline">+{hidden}</Badge>
                ) : null}
              </>
            )}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-64 p-0"
      >
        <div className="border-b p-2">
          <Input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("common.actions.search")}
            className="h-8"
          />
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {loading ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              {t("common.status.loading")}
            </p>
          ) : filtered.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              {emptyText ?? t("common.status.empty")}
            </p>
          ) : (
            filtered.map((option) => {
              const checked = selected.has(option.value);
              return (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                >
                  <Checkbox
                    className="mt-0.5"
                    checked={checked}
                    onCheckedChange={(next) =>
                      toggle(option.value, next === true)
                    }
                  />
                  <span className="grid">
                    <span>{option.label}</span>
                    {option.hint ? (
                      <span className="text-xs text-muted-foreground">
                        {option.hint}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })
          )}
        </div>
        {filtered.length > 0 ? (
          <div className="flex items-center justify-between border-t px-2 py-1.5 text-xs">
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={toggleAllFiltered}
            >
              {allFilteredSelected
                ? t("common.actions.clear")
                : t("common.status.all")}
            </button>
            <span className="text-muted-foreground">
              {value.length}/{options.length}
            </span>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
