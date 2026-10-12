import type { ReactNode } from "react";
import type { IFieldMeta, IFieldOption, TFieldUiType } from "@payback-billing/contracts";
import type {
  Control,
  ControllerRenderProps,
  FieldValues,
  Path,
  UseFormRegister,
} from "react-hook-form";

/**
 * Per-field UI overrides for one form instance.
 * Schema `field()` meta is the default; this layer wins.
 *
 * Patterns:
 * - label / placeholder / type / options → tweak stock controls
 * - options from API → pass array from parent (re-renders update select)
 * - options from other fields → (values) => … with useWatch under the hood
 * - hide / disable by values or bool
 * - full custom control → render()
 */
export type FieldUiConfig<TValues extends FieldValues = FieldValues> = {
  label?: string;
  placeholder?: string;
  /** Force control type (e.g. text → select when options come from API). */
  type?: TFieldUiType;
  options?: IFieldOption[] | ((values: TValues) => IFieldOption[]);
  disabled?: boolean | ((values: TValues) => boolean);
  hidden?: boolean | ((values: TValues) => boolean);
  /**
   * Replace the stock control. Still receives label shell props if you use them;
   * return the full field UI (label + input + error) or just the control.
   */
  render?: (props: FieldRenderProps<TValues>) => ReactNode;
  /**
   * Content pinned inside the input, before the text — an icon, a currency
   * symbol, a fixed prefix. The input is padded to make room.
   *
   * `email` and `password` fields get an icon here automatically; set this to
   * override it, or to `null` to remove it.
   */
  startAdornment?: ReactNode | null;
  /**
   * Content pinned inside the input, after the text — a unit, a hint, a button.
   *
   * `password` fields get a show/hide toggle here automatically; set this to
   * override it, or to `null` to remove it.
   */
  endAdornment?: ReactNode | null;
  /** `date` fields: earliest / latest selectable day (e.g. no future birthdays). */
  minDate?: Date;
  maxDate?: Date;
  /**
   * `combobox` fields: search the options on the server. Given, the box stops
   * filtering what it holds and asks for matches instead — for a list longer
   * than one page of options (clients, suppliers, products).
   */
  onSearch?: (text: string) => void;
};

/**
 * Keyed by RHF `Path`, so nested forms address leaves by dot-path
 * (`time.dateFormat`) with the same key checking flat forms get.
 */
export type FieldConfigMap<TValues extends FieldValues> = Partial<
  Record<Path<TValues>, FieldUiConfig<TValues>>
>;

/** Meta after schema defaults + static fieldConfig merges (before value-driven options). */
export type ResolvedFieldMeta = IFieldMeta & {
  label?: string;
  placeholder?: string;
  type: TFieldUiType;
  options?: IFieldOption[];
  startAdornment?: ReactNode | null;
  endAdornment?: ReactNode | null;
  minDate?: Date;
  maxDate?: Date;
  onSearch?: (text: string) => void;
};

export type FieldRenderProps<TValues extends FieldValues> = {
  name: Path<TValues>;
  meta: ResolvedFieldMeta;
  error?: string;
  disabled: boolean;
  control: Control<TValues>;
  register: UseFormRegister<TValues>;
  /** Controllers: value / onChange / onBlur / ref for controlled components. */
  field: ControllerRenderProps<TValues, Path<TValues>>;
  /**
   * The form's current values, already watched by the field shell.
   *
   * A control that depends on a sibling field — a province list narrowed to the
   * country above it — reads it from here. Calling `useWatch` inside `render`
   * instead would be a hook in a callback that React may not run every render.
   */
  values: TValues;
};

export function resolveCondition<TValues extends FieldValues>(
  rule: boolean | ((values: TValues) => boolean) | undefined,
  values: TValues,
  fallback = false,
): boolean {
  if (rule === undefined) return fallback;
  return typeof rule === "function" ? rule(values) : rule;
}

export function resolveOptions<TValues extends FieldValues>(
  options: FieldUiConfig<TValues>["options"] | undefined,
  values: TValues,
  fallback?: IFieldOption[],
): IFieldOption[] | undefined {
  if (options === undefined) return fallback;
  return typeof options === "function" ? options(values) : options;
}

/** Merge schema meta with static (non-value) overrides from fieldConfig. */
export function mergeFieldMeta(
  base: IFieldMeta,
  ui?: Pick<
    FieldUiConfig,
    | "label"
    | "placeholder"
    | "type"
    | "startAdornment"
    | "endAdornment"
    | "minDate"
    | "maxDate"
    | "onSearch"
  >,
): ResolvedFieldMeta {
  return {
    ...base,
    ...(ui?.label !== undefined ? { label: ui.label } : null),
    ...(ui?.placeholder !== undefined ? { placeholder: ui.placeholder } : null),
    ...(ui?.type !== undefined ? { type: ui.type } : null),
    // `null` is meaningful here — it opts out of the automatic adornment — so
    // both slots are carried through whenever the key is present at all.
    ...(ui && "startAdornment" in ui
      ? { startAdornment: ui.startAdornment }
      : null),
    ...(ui && "endAdornment" in ui ? { endAdornment: ui.endAdornment } : null),
    ...(ui?.minDate ? { minDate: ui.minDate } : null),
    ...(ui?.maxDate ? { maxDate: ui.maxDate } : null),
    ...(ui?.onSearch ? { onSearch: ui.onSearch } : null),
    ...(ui?.onSearch ? { onSearch: ui.onSearch } : null),
    type: ui?.type ?? base.type,
  };
}
