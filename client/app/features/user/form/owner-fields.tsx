import { useState, type ReactNode } from "react";
import { UserPlus } from "lucide-react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { useFormState } from "react-hook-form";
import { useI18n } from "~/hooks";
import { FormSection } from "~/components/form-ui/form-section";
import { OpsComponent, type OpsStore } from "~/ops";

export type OwnerFieldsProps<TValues extends FieldValues> = {
  form: UseFormReturn<TValues>;
  /** The page store, for mounting the `pickUser` op as the picker. */
  store: OpsStore;
  /** Where the owner ref lives in the form — `user` on business and client create. */
  name?: string;
  /**
   * The generated inputs for a new user, in the order they should appear.
   * The caller passes them because they come from its own schema form.
   */
  newUserFields: ReactNode;
  label?: string;
  description?: string;
};

/**
 * Choose who owns the record being created: an existing user, or a new one.
 *
 * There is one control, not a pair of mode buttons — the dropdown *is* the
 * choice. "Create new user" is pinned to the top of its list, so it is
 * reachable immediately and, crucially, still reachable after a search that
 * found nobody, which is exactly the moment you want it.
 *
 * The owner is a discriminated union (`ownerRefSchema`) and `mode` is what tells
 * the server whether to reuse a user or create one — only the `new` branch
 * returns credentials to hand over. So picking either path rewrites the whole
 * ref: the branches share no fields, and leaving the other one's values behind
 * would fail validation against the union.
 */
export function OwnerFields<TValues extends FieldValues>({
  form,
  store,
  name = "user",
  newUserFields,
  label,
  description,
}: OwnerFieldsProps<TValues>) {
  const { t } = useI18n();
  const modePath = `${name}.mode` as Path<TValues>;
  const userIdPath = `${name}.userId` as Path<TValues>;

  /**
   * Which branch is on screen is React state, not a `watch` of the form.
   *
   * `setValue` on the parent `user` path does update the values — but whether a
   * `watch` of the nested `user.mode` re-renders the component that *owns* the
   * form is react-hook-form's business, and the layout should not be betting on
   * it. Owning it here means choosing "create" reveals the fields immediately,
   * every time. The form is still written, because `mode` is part of the payload.
   */
  const [mode, setModeState] = useState<"existing" | "new">(
    (form.getValues(modePath) as "existing" | "new" | undefined) ?? "existing",
  );
  const selectedId = form.watch(userIdPath) as string | undefined;
  /** Shown beside the date of birth so a mistyped year is obvious. */
  const age = ageFromDateOfBirth(
    form.watch(`${name}.dateOfBirth` as Path<TValues>),
  );

  /**
   * Subscribed through `useFormState` rather than read off `formState` directly,
   * so the message appears as soon as validation fails — reading the object does
   * not subscribe the component to it.
   */
  const { errors } = useFormState({ control: form.control });
  const ownerErrors = (errors as Record<string, unknown>)[name] as
    | { message?: string; userId?: { message?: string } }
    | undefined;
  const pickerError = ownerErrors?.userId?.message ?? ownerErrors?.message;

  /**
   * Replace the whole owner ref.
   *
   * `seedName` carries whatever was typed to search into the new user's first
   * name, so choosing "create" after searching does not throw the text away.
   * `userId` is the user picked from the list.
   */
  const setMode = (
    next: "existing" | "new",
    seedName = "",
    userId = "",
  ) => {
    setModeState(next);
    form.setValue(
      name as Path<TValues>,
      (next === "existing"
        ? { mode: "existing", userId }
        : {
            mode: "new",
            firstName: seedName,
            lastName: "",
            email: "",
          }) as never,
      { shouldValidate: next === "existing" && userId !== "" },
    );
  };

  return (
    <FormSection
      title={label ?? t("users.owner.legend")}
      form={form}
      names={[name]}
      grid={false}
      defaultOpen
    >
      <div className="grid gap-4">
        <p className="text-xs text-muted-foreground">
          {description ?? t("users.owner.hint")}
        </p>

        {/* Always on screen, whichever way the choice went — it is how you
            change your mind, so hiding it would strand anyone who picked
            "create". */}
        <OpsComponent
          store={store}
          name="pickUser"
          field={{
            name: userIdPath,
            label: t("users.owner.pickLabel"),
            value: mode === "existing" ? (selectedId ?? "") : "",
            /**
             * Picking someone rewrites the whole ref, not just the id: the form
             * may still be holding the `new` branch, and setting `userId` on
             * that would leave a hybrid matching neither side of the union.
             */
            onChange: (value) =>
              setMode("existing", "", typeof value === "string" ? value : ""),
            error: pickerError,
          }}
          componentProps={{
            actions: [
              {
                id: "create-user",
                label: t("users.owner.createNew"),
                description: t("users.owner.createNewHint"),
                placement: "top",
                icon: <UserPlus className="size-4" />,
                onSelect: (search: string) => setMode("new", search),
              },
            ],
          }}
        />

        {/* Only when creating: the dropdown above stays either way. */}
        {mode === "new" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="text-xs font-medium sm:col-span-2">
              {t("users.owner.creatingNew")}
            </p>
            {newUserFields}
            {age == null ? null : (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {t("users.owner.age", { age: String(age) })}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </FormSection>
  );
}

/**
 * Age in whole years, or `null` when there is no usable date of birth.
 *
 * Derived rather than stored: an age column would be wrong by up to a year the
 * moment it was written. Subtracting the years and then stepping back one if the
 * birthday has not yet come round this year is what makes it exact.
 */
export function ageFromDateOfBirth(value: unknown): number | null {
  if (!value) return null;
  const born = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(born.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const monthDelta = today.getMonth() - born.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < born.getDate())) {
    age -= 1;
  }

  // A future or absurd date is bad input, not a negative age.
  return age >= 0 && age < 150 ? age : null;
}
