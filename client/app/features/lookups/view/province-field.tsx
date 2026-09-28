import { useEffect, useRef, type ReactNode } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { useOp, type OpsStore } from "~/ops";

export type ProvinceScopeProps<TValues extends FieldValues> = {
  form: UseFormReturn<TValues>;
  /** The page store, for reaching the `pickProvince` op. */
  store: OpsStore;
  /** Path prefix for a nested company fieldset — `"company."` on create forms. */
  prefix?: string;
  /** The generated province field, rendered as-is. */
  children: ReactNode;
};

/**
 * Keeps the province catalogue scoped to the country the form holds.
 *
 * The province field itself is an ordinary generated control — this only wraps
 * it, the way `OwnerFields` wraps the generated user inputs. All it does is
 * watch the country and push it into the `pickProvince` op's params so that op
 * refetches; the op stays a plain catalogue query that knows nothing about
 * countries.
 *
 * Both fields store names rather than ids, because that is what an invoice
 * prints and what the FBR payload carries.
 */
export function ProvinceScope<TValues extends FieldValues>({
  form,
  store,
  prefix = "",
  children,
}: ProvinceScopeProps<TValues>) {
  const countryPath = `${prefix}companyCountry` as Path<TValues>;
  const provincePath = `${prefix}companyProvince` as Path<TValues>;

  const country = form.watch(countryPath) as string | undefined;
  const provinces = useOp(store, "pickProvince");

  /**
   * The country as of the last run, so a *change* can be told from the first
   * render. An edit form loads with both already set, and clearing the province
   * on mount would silently drop a saved value.
   */
  const lastCountry = useRef(country);

  useEffect(() => {
    if (provinces.kind === "query") {
      // Merged into the op's params, so the picker's own search survives.
      provinces.setParams({ country: country ?? "", page: 1 });
    }

    if (lastCountry.current !== country) {
      lastCountry.current = country;
      // The old province belonged to the old country.
      if (form.getValues(provincePath)) {
        form.setValue(provincePath, "" as never, { shouldValidate: false });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country]);

  return <>{children}</>;
}
