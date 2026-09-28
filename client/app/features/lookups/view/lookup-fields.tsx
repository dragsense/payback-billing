import type { FieldValues } from "react-hook-form";
import type { FieldUiConfig } from "~/lib/form";
import { OpsComponent, type OpsStore } from "~/ops";

/**
 * A catalogue picker as a `SchemaForm` `fieldConfig` entry.
 *
 * The control is the op's own component, mounted through `OpsComponent`, so the
 * host form supplies no fetching, no options and no loading state — it only says
 * which op fills this field.
 *
 * For a catalogue that depends on another field, don't use this: render a small
 * component that watches the field it depends on and sets the op's params, the
 * way `CompanyGeoFields` does for a province following its country.
 */
export function lookupPickerField<TValues extends FieldValues = FieldValues>(
  store: OpsStore,
  opName: string,
  options: {
    label?: string;
    placeholder?: string;
    /** Same as any field's — e.g. a province before its country is chosen. */
    disabled?: FieldUiConfig<TValues>["disabled"];
  } = {},
): FieldUiConfig<TValues> {
  return {
    ...(options.label ? { label: options.label } : {}),
    ...(options.placeholder ? { placeholder: options.placeholder } : {}),
    ...(options.disabled !== undefined ? { disabled: options.disabled } : {}),
    render: ({ name, field, disabled, error, meta }) => (
      <OpsComponent
        store={store}
        name={opName}
        field={{
          name,
          label: meta.label,
          value: field.value == null ? "" : String(field.value),
          onChange: field.onChange,
          onBlur: field.onBlur,
          disabled,
          error,
        }}
        componentProps={{ placeholder: meta.placeholder }}
      />
    ),
  };
}

/**
 * The same picker keyed by its field path, for spreading into a `fieldConfig`.
 *
 * Spreading rather than assigning to the key directly is what lets a form use
 * this without naming its own values type: a one-key record goes in under the
 * map's index signature, while a direct assignment is checked against that
 * exact key's type.
 */
export function lookupPickerFieldAt(
  store: OpsStore,
  path: string,
  opName: string,
  options: {
    label?: string;
    placeholder?: string;
    disabled?: FieldUiConfig["disabled"];
  } = {},
): Record<string, FieldUiConfig> {
  return { [path]: lookupPickerField(store, opName, options) };
}

/**
 * The six invoice-tax catalogue fields, which the billing form and both
 * subscription-plan forms all show identically.
 *
 * Defined once here so those three forms stay in step: the same catalogues, the
 * same labels, and inline "add a rate that isn't listed" in all of them.
 */
export function taxLookupFields<TValues extends FieldValues = FieldValues>(
  store: OpsStore,
  t: (key: never) => string,
): Record<string, FieldUiConfig<TValues>> {
  const label = (key: string) => t(`invoiceTax.${key}` as never);
  return {
    taxRate: lookupPickerField<TValues>(store, "pickTaxRate", {
      label: label("taxRate"),
    }),
    hsCode: lookupPickerField<TValues>(store, "pickHsCode", {
      label: label("hsCode"),
    }),
    uoM: lookupPickerField<TValues>(store, "pickUom", { label: label("uoM") }),
    saleType: lookupPickerField<TValues>(store, "pickSaleType", {
      label: label("saleType"),
    }),
    sroNo: lookupPickerField<TValues>(store, "pickSro", {
      label: label("sroNo"),
    }),
    itemNo: lookupPickerField<TValues>(store, "pickItemNo", {
      label: label("itemNo"),
    }),
  };
}
