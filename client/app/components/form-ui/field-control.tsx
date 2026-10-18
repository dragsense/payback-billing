import * as React from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import type { IFieldMeta } from "@payback-billing/contracts";
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
  type UseFormRegister,
} from "react-hook-form";
import {
  DatePicker,
  DateRangePicker,
  type DateRangeValue,
} from "~/components/form-ui/date-picker";
import { Combobox } from "~/components/layout-ui/combobox";
import { MultiSelect } from "./multi-select";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { cn } from "~/lib/utils";
import { FieldError } from "./field-error";

function toDateValue(value: unknown): Date | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value;
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return undefined;
}

function toDateRangeValue(value: unknown): DateRangeValue | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) {
    const from = toDateValue(value[0]);
    const to = toDateValue(value[1]);
    return from || to ? { from, to } : undefined;
  }
  if (typeof value === "object" && value !== null && ("from" in value || "to" in value)) {
    const v = value as { from?: unknown; to?: unknown };
    const from = toDateValue(v.from);
    const to = toDateValue(v.to);
    return from || to ? { from, to } : undefined;
  }
  return undefined;
}

export type FieldControlProps<TFieldValues extends FieldValues> = {
  name: Path<TFieldValues>;
  /** Schema meta plus the adornments `fieldConfig` may add. */
  meta: IFieldMeta & {
    startAdornment?: React.ReactNode | null;
    endAdornment?: React.ReactNode | null;
    minDate?: Date;
    maxDate?: Date;
    onSearch?: (text: string) => void;
  };
  register: UseFormRegister<TFieldValues>;
  control: Control<TFieldValues>;
  error?: string;
  disabled?: boolean;
};

/** Renders one control from resolved meta (schema field() + fieldConfig). */
export function FieldControl<TFieldValues extends FieldValues>({
  name,
  meta,
  register,
  control,
  error,
  disabled = false,
}: FieldControlProps<TFieldValues>) {
  const label = meta.label ?? String(name);
  // Declared unconditionally — the password branch is far below, and a hook
  // cannot sit behind the early returns between here and there.
  const [revealed, setRevealed] = React.useState(false);

  if (meta.type === "hidden") {
    return <input type="hidden" {...register(name)} />;
  }

  if (meta.type === "switch") {
    return (
      <div className="flex items-center gap-3">
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <Switch
              id={name}
              checked={Boolean(field.value)}
              disabled={disabled}
              onCheckedChange={field.onChange}
            />
          )}
        />
        <Label htmlFor={name}>{label}</Label>
        <FieldError message={error} />
      </div>
    );
  }

  if (meta.type === "textarea") {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Textarea
          id={name}
          placeholder={meta.placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          {...register(name)}
        />
        <FieldError message={error} />
      </div>
    );
  }

  if (meta.type === "date") {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <DatePicker
              value={toDateValue(field.value)}
              onChange={(date) => field.onChange(date ?? null)}
              placeholder={meta.placeholder}
              disabled={disabled}
              fromDate={meta.minDate}
              toDate={meta.maxDate}
              className="h-11 w-full"
            />
          )}
        />
        <FieldError message={error} />
      </div>
    );
  }

  if (meta.type === "dateRange") {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <DateRangePicker
              value={toDateRangeValue(field.value)}
              onChange={(range) =>
                field.onChange(range?.from ? [range.from, range.to ?? null] : undefined)
              }
              placeholder={meta.placeholder}
              disabled={disabled}
              className="h-11 w-full"
            />
          )}
        />
        <FieldError message={error} />
      </div>
    );
  }

  // Static option lists only. A remote-search picker (users, clients,
  // companies) comes in through `fieldConfig.<path>.render` instead, since the
  // schema cannot say which op to query.
  if (meta.type === "multiSelect") {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <MultiSelect
              id={name}
              options={meta.options ?? []}
              value={Array.isArray(field.value) ? field.value.map(String) : []}
              onChange={field.onChange}
              placeholder={meta.placeholder}
              disabled={disabled}
              invalid={Boolean(error)}
            />
          )}
        />
        <FieldError message={error} />
      </div>
    );
  }

  if (meta.type === "combobox") {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <Combobox
              id={name}
              options={meta.options ?? []}
              value={field.value == null ? null : String(field.value)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={meta.placeholder}
              disabled={disabled}
              invalid={Boolean(error)}
              onSearchChange={meta.onSearch}
            />
          )}
        />
        <FieldError message={error} />
      </div>
    );
  }

  if (meta.type === "select") {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <Select
              // Always controlled: `undefined` would let Radix keep showing the
              // last pick after a clear, so an empty value is passed as "".
              value={field.value != null ? String(field.value) : ""}
              onValueChange={field.onChange}
              disabled={disabled}
            >
              <SelectTrigger
                id={name}
                className="w-full data-[size=default]:h-11"
                aria-invalid={Boolean(error)}
              >
                <SelectValue placeholder={meta.placeholder ?? "Select…"} />
              </SelectTrigger>
              <SelectContent>
                {(meta.options ?? []).map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError message={error} />
      </div>
    );
  }

  const isPassword = meta.type === "password";
  // A password field is only ever `password` or `text`; the toggle below flips it.
  const inputType = isPassword
    ? revealed
      ? "text"
      : "password"
    : meta.type === "email" || meta.type === "number"
      ? meta.type
      : "text";

  // `email` and `password` carry an icon by default, since they are the two
  // fields a form almost always wants marked. `null` from fieldConfig opts out;
  // `undefined` means "not specified", so the default still applies.
  const startAdornment =
    meta.startAdornment !== undefined
      ? meta.startAdornment
      : meta.type === "email"
        ? <Mail className="size-4" />
        : isPassword
          ? <Lock className="size-4" />
          : null;

  // Password fields reveal themselves without every caller wiring a button.
  const endAdornment =
    meta.endAdornment !== undefined
      ? meta.endAdornment
      : isPassword
        ? (
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onClick={() => setRevealed((prev) => !prev)}
              aria-label={revealed ? "Hide password" : "Show password"}
              aria-pressed={revealed}
              className="text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              {revealed ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          )
        : null;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <div className="relative">
        {startAdornment ? (
          // Not interactive, so clicks fall through to the input.
          <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center text-muted-foreground">
            {startAdornment}
          </span>
        ) : null}
        <Input
          id={name}
          type={inputType}
          // Without a step the browser rejects decimals (e.g. 1250.50).
          step={inputType === "number" ? "any" : undefined}
          inputMode={inputType === "number" ? "decimal" : undefined}
          placeholder={meta.placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className={cn(startAdornment && "pl-9", endAdornment && "pr-9")}
          {...register(name)}
        />
        {endAdornment ? (
          <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
            {endAdornment}
          </span>
        ) : null}
      </div>
      <FieldError message={error} />
    </div>
  );
}
