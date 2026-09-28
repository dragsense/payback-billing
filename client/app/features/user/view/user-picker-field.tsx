import { useEffect, useMemo, useState } from "react";
import type { IAuthUser, IPaginatedResponse } from "@payback-billing/contracts";
import {
  Combobox,
  type ComboboxAction,
  type ComboboxOption,
} from "~/components/layout-ui";
import { FieldError } from "~/components/form-ui";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";

const SEARCH_DEBOUNCE_MS = 250;

/**
 * Pick an existing user — the `pickUser` op's own UI.
 *
 * Mounted as a form control (`<OpsComponent store={store} name="pickUser"
 * field={…} />`), so a form that needs to choose a user neither queries the
 * users endpoint nor holds its search state.
 *
 * Search runs on the server: the user table is unbounded, so filtering a page of
 * twenty in the browser would silently hide most of it.
 */
export function UserPickerField({
  data,
  isPending,
  setParams,
  field,
  actions,
}: QueryOpComponentProps & {
  /** Commands pinned into the list — "Create new user" and the like. */
  actions?: ComboboxAction[];
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setParams({ search: debounced, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const users = useMemo(
    () => (data as IPaginatedResponse<IAuthUser> | undefined)?.data ?? [],
    [data],
  );

  const current = field?.value == null ? "" : String(field.value);

  const options = useMemo<ComboboxOption[]>(() => {
    const mapped: ComboboxOption[] = users.map((user) => ({
      value: user.id,
      label:
        [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email,
      // Two people can share a name; the email is what tells them apart.
      description: user.email,
    }));

    // Keep an already-chosen user visible even when the search has moved on.
    if (current && !mapped.some((option) => option.value === current)) {
      const selected = field?.selectedOption;
      mapped.unshift({
        value: current,
        label: selected?.label ?? current,
        ...(selected?.description ? { description: selected.description } : {}),
      });
    }
    return mapped;
  }, [users, current, field?.selectedOption]);

  if (!field) return null;

  return (
    <div className="space-y-1.5">
      {field.label ? <Label htmlFor={field.name}>{field.label}</Label> : null}
      <Combobox
        id={field.name}
        options={options}
        value={current || null}
        onChange={(value) => {
          field.onChange(value);
          field.onSelectRecord?.(
            users.find((user) => user.id === value) ?? null,
          );
        }}
        onBlur={field.onBlur}
        disabled={field.disabled}
        invalid={Boolean(field.error)}
        loading={isPending}
        onSearchChange={setSearch}
        // Not filtered by the search, so it is there when nothing matched.
        actions={actions}
        placeholder={t("users.picker.placeholder")}
        searchPlaceholder={t("users.picker.searchPlaceholder")}
        emptyText={t("users.picker.noMatches")}
      />
      <FieldError message={field.error} />
    </div>
  );
}
