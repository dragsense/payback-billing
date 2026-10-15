import type {
  IPaginatedResponse,
  IProductCategory,
} from "@payback-billing/contracts";
import { useEffect, useMemo, useState } from "react";
import { FieldError } from "~/components/form-ui";
import {
  Combobox,
  type ComboboxAction,
  type ComboboxOption,
} from "~/components/layout-ui";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { useMaybeOp, type QueryOpComponentProps } from "~/ops";

const SEARCH_DEBOUNCE_MS = 250;

/**
 * The category picker on the product form — the `pickProductCategory` op's
 * own UI, mounted as a form control. It searches the categories on the
 * server and, like the tax-rate picker, offers "Add <typed text>" when
 * nothing matches: the category is created and selected in one step.
 *
 * The form keeps the category id; the name is shown as the option label.
 */
export function ProductCategoryPickerField({
  data,
  isPending,
  setParams,
  field,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  // Optional: a pack without the create op simply offers no inline create.
  const createOp = useMaybeOp(store, "createProductCategory");

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setParams({ search: debounced, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const rows = useMemo(
    () => (data as IPaginatedResponse<IProductCategory> | undefined)?.data ?? [],
    [data],
  );
  const current = field?.value == null ? "" : String(field.value);

  const options = useMemo<ComboboxOption[]>(() => {
    const mapped = rows.map((row) => ({ value: row.id, label: row.name }));
    if (
      field?.selectedOption &&
      !mapped.some((option) => option.value === field.selectedOption?.value)
    ) {
      mapped.unshift(field.selectedOption);
    } else if (current && !mapped.some((option) => option.value === current)) {
      mapped.unshift({ value: current, label: current });
    }
    return mapped;
  }, [rows, current, field?.selectedOption]);

  if (!field) return null;

  const actions: ComboboxAction[] = [
    // Always there once something is chosen, so a product can be left without one.
    {
      id: "clear-category",
      label: t("productCategories.picker.none"),
      icon: null,
      placement: "bottom",
      visible: () => Boolean(current),
      onSelect: () => field.onChange(null),
    },
    ...(createOp?.kind === "mutation" && createOp.allowed
      ? [
          {
            id: "create-category",
            label: t("productCategories.picker.create", { name: search.trim() }),
            visible: (typed: string) =>
              typed.length > 0 &&
              !rows.some((row) => row.name.toLowerCase() === typed.toLowerCase()),
            onSelect: (typed: string) => {
              // Created first, then selected — so the form only ever holds a
              // category the server has stored.
              setCreateError(null);
              void createOp
                .run({ name: typed })
                .then((created) => {
                  const row = created as IProductCategory | undefined;
                  if (row?.id) field.onChange(row.id);
                })
                .catch((error: unknown) => {
                  setCreateError(
                    error instanceof Error
                      ? error.message
                      : t("productCategories.createFailed"),
                  );
                });
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-1.5">
      {field.label ? <Label htmlFor={field.name}>{field.label}</Label> : null}
      <Combobox
        id={field.name}
        options={options}
        value={current || null}
        onChange={field.onChange}
        onBlur={field.onBlur}
        disabled={field.disabled}
        invalid={Boolean(field.error)}
        loading={isPending}
        onSearchChange={setSearch}
        placeholder={t("productCategories.picker.placeholder")}
        searchPlaceholder={t("productCategories.picker.search")}
        emptyText={t("productCategories.empty")}
        actions={actions}
      />
      <FieldError message={field.error ?? createError ?? undefined} />
    </div>
  );
}
