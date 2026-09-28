import { useEffect, useMemo, useState } from "react";
import type {
  ILookupValue,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  Combobox,
  type ComboboxAction,
  type ComboboxOption,
} from "~/components/layout-ui";
import { FieldError } from "~/components/form-ui";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { useMaybeOp, type QueryOpComponentProps } from "~/ops";
import type { LookupKind } from "../kinds";

const SEARCH_DEBOUNCE_MS = 250;

export type LookupPickerOptions = {
  /** Which catalogue this picker reads — fixed per op. */
  kind: LookupKind;
  /**
   * What the form stores: the row's `value` (tax fields, country and province
   * names, which are what the authority expects) or its `id` (a province's
   * parent country).
   */
  valueKey?: "value" | "id";
  /** Offer "Add <typed text>" when the search matches nothing. */
  allowCreate?: boolean;
};

/**
 * A searchable catalogue picker, built as a query op's own UI.
 *
 * Every catalogue select in the app goes through this: the op owns the fetching,
 * paging and search, and the host mounts it as a form control —
 * `<OpsComponent store={store} name="pickUom" field={…} />` — so no form
 * re-declares the query or reaches for the lookups service itself.
 *
 * Searching is delegated to the server (`setParams({ search })`, debounced), so
 * a 7769-row catalogue is never pulled down to filter in the browser.
 *
 * One component, one op per catalogue: a form showing UoM and HS code at the
 * same time needs two independent queries, and ops are keyed by name.
 */
export function createLookupPickerField(options: LookupPickerOptions) {
  const { kind, valueKey = "value", allowCreate = false } = options;

  function LookupPickerField({
    data,
    isPending,
    setParams,
    field,
    store,
    actions,
    placeholder,
  }: QueryOpComponentProps & {
    /** Commands pinned into the list, before this catalogue's own create. */
    actions?: ComboboxAction[];
    /** Overrides the trigger's placeholder — e.g. "Pick a country first". */
    placeholder?: string;
  }) {
    const { t } = useI18n();
    /**
     * `useMaybeOp`, not `useOp`: only the packs whose forms offer inline create
     * carry `createLookup`, and `useOp` throws for an op a pack does not have.
     */
    const createOp = useMaybeOp(store, "createLookup");

    const [search, setSearch] = useState("");
    const [debounced, setDebounced] = useState("");

    useEffect(() => {
      const timer = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
      return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
      // Merged, so params the host set — a province's country — are kept.
      setParams({ search: debounced, page: 1 });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debounced]);

    const rows = useMemo(
      () => (data as IPaginatedResponse<ILookupValue> | undefined)?.data ?? [],
      [data],
    );

    const current = field?.value == null ? "" : String(field.value);

    const comboOptions = useMemo<ComboboxOption[]>(() => {
      const mapped = rows.map((row) => ({
        value: String(row[valueKey]),
        label: row.value,
      }));
      /**
       * A saved value can sit outside the page currently loaded — the form would
       * then show the placeholder over a field that is actually set. Fold it in
       * so the control always renders what it holds.
       */
      if (current && !mapped.some((option) => option.value === current)) {
        mapped.unshift({
          value: current,
          label: field?.selectedOption?.label ?? current,
        });
      }
      return mapped;
    }, [rows, current, field?.selectedOption?.label]);

    if (!field) return null;

    const mayCreate =
      allowCreate &&
      createOp?.kind === "mutation" &&
      createOp.allowed !== false;

    /**
     * "Add what I typed" — pinned to the top of the list like every other
     * dropdown command, and hidden until there is something to add that is not
     * already in the catalogue.
     */
    const createAction: ComboboxAction[] = mayCreate
      ? [
          {
            id: "create-value",
            label: t("lookups.combobox.create", { value: search.trim() }),
            visible: (typed) =>
              typed.length > 0 &&
              !rows.some(
                (row) => row.value.toLowerCase() === typed.toLowerCase(),
              ),
            onSelect: (typed) => {
              /**
               * Creating from here writes to the catalogue and selects the
               * result, so the value the form keeps is one the server has
               * actually stored. `createLookup`'s own `onSuccess` refreshes the
               * list this picker reads.
               *
               * Nothing scopes the new row: only the rate catalogue offers this,
               * and rates are global. A scoped catalogue — a province under its
               * country — is added from the lookups page instead.
               */
              if (createOp?.kind !== "mutation") return;
              void createOp
                .run({ kind, value: typed })
                .then((created) => {
                  const row = created as ILookupValue | undefined;
                  if (row) field.onChange(String(row[valueKey]));
                })
                .catch(() => {});
            },
          },
        ]
      : [];

    return (
      <div className="space-y-1.5">
        {field.label ? <Label htmlFor={field.name}>{field.label}</Label> : null}
        <Combobox
          id={field.name}
          options={comboOptions}
          value={current || null}
          onChange={field.onChange}
          onBlur={field.onBlur}
          disabled={field.disabled}
          invalid={Boolean(field.error)}
          loading={isPending}
          onSearchChange={setSearch}
          placeholder={placeholder ?? t("lookups.picker.placeholder")}
          searchPlaceholder={t("lookups.searchPlaceholder")}
          emptyText={t("lookups.empty")}
          // The host's own commands first, then this catalogue's inline create.
          actions={[...(actions ?? []), ...createAction]}
        />
        <FieldError message={field.error} />
      </div>
    );
  }

  LookupPickerField.displayName = `LookupPickerField(${kind})`;
  return LookupPickerField;
}
