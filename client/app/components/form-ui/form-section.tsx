import type { ReactNode } from "react";
import { ChevronDown, TriangleAlert } from "lucide-react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { useFormState } from "react-hook-form";
import { cn } from "~/lib/utils";

export type FormSectionProps<TValues extends FieldValues = FieldValues> = {
  title: string;
  children: ReactNode;
  /** Open on first render. Give the section a user is most likely to edit. */
  defaultOpen?: boolean;
  /** Lay the body out as the form's two-column grid. Off for custom bodies. */
  grid?: boolean;
  /** A count or hint beside the title, e.g. how many toggles are on. */
  badge?: ReactNode;
  className?: string;
  /**
   * The form this section belongs to. Pass it together with `names` to have the
   * header flag validation errors hidden inside a collapsed section.
   */
  form?: UseFormReturn<TValues>;
  /**
   * Field names this section contains. A name also matches everything beneath
   * it, so `"invoiceSettings"` covers `invoiceSettings.hideDiscount` and a
   * section holding an array can just name the array.
   */
  names?: string[];
  /** Force the error state on, for sections whose errors are tracked elsewhere. */
  invalid?: boolean;
};

/**
 * A collapsible block inside a `SchemaForm` grid.
 *
 * These forms carry a lot of optional detail — filing fields, invoice toggles,
 * extra information — and showing all of it at once buries the handful of fields
 * most entries actually need. Each section folds instead.
 *
 * Folding hides validation errors, though: a submit could fail with every
 * section closed and nothing on screen to say why. So a section given `form` and
 * `names` turns its header red and shows a warning icon when a field inside it
 * is invalid, which points at the section to open.
 *
 * It spans both columns and re-establishes the grid inside, so the parent's
 * `sm:grid-cols-2` still applies to the fields within. Built on `<details>`, so
 * it works without JavaScript state and stays keyboard-accessible for free.
 */
export function FormSection<TValues extends FieldValues = FieldValues>({
  form,
  names,
  invalid = false,
  ...frame
}: FormSectionProps<TValues>) {
  // Errors can only be followed for a section that says which form and which
  // fields it holds. One that does not — a custom body beside the form —
  // must not subscribe to form state at all: outside a form provider there is
  // none to subscribe to, and `useFormState` throws.
  if (form && names?.length) {
    return (
      <TrackedFormSection
        {...frame}
        form={form}
        names={names}
        invalid={invalid}
      />
    );
  }
  return <FormSectionFrame {...frame} hasError={invalid} />;
}

/** A section that follows its fields' validation errors. */
function TrackedFormSection<TValues extends FieldValues>({
  form,
  names,
  invalid,
  ...frame
}: TFrameProps & {
  form: UseFormReturn<TValues>;
  names: string[];
  invalid: boolean;
}) {
  const hasError = useSectionError(form, names) || invalid;
  return <FormSectionFrame {...frame} hasError={hasError} />;
}

type TFrameProps = Pick<
  FormSectionProps,
  "title" | "children" | "defaultOpen" | "grid" | "badge" | "className"
>;

function FormSectionFrame({
  title,
  children,
  defaultOpen = false,
  grid = true,
  badge,
  className,
  hasError,
}: TFrameProps & { hasError: boolean }) {
  return (
    <details
      open={defaultOpen}
      className={cn(
        "group rounded-lg border sm:col-span-2",
        hasError ? "border-destructive/60 bg-destructive/5" : "border-border/70",
        className,
      )}
    >
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-semibold",
          hasError && "text-destructive",
        )}
      >
        <span className="flex items-center gap-2">
          {hasError ? (
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
          ) : null}
          {title}
          {badge}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 transition-transform group-open:rotate-180",
            hasError ? "text-destructive" : "text-muted-foreground",
          )}
        />
      </summary>
      <div
        className={cn(
          "border-t p-3",
          hasError ? "border-destructive/60" : "border-border/70",
          grid && "grid grid-cols-1 gap-4 sm:grid-cols-2",
        )}
      >
        {children}
      </div>
    </details>
  );
}

/**
 * Whether any of `names` (or anything nested under one) is currently invalid.
 *
 * `useFormState` is subscribed to the whole `errors` object rather than to
 * `names`, because its `name` filter matches exact paths only and these
 * sections need prefixes — naming `lineItems` has to catch
 * `lineItems.2.quantity`. Only ever called with a real form — see
 * `FormSection`.
 */
function useSectionError<TValues extends FieldValues>(
  form: UseFormReturn<TValues>,
  names: string[],
): boolean {
  const { errors } = useFormState({ control: form.control });

  const invalidPaths = collectErrorPaths(errors as Record<string, unknown>);
  return names.some((name) =>
    invalidPaths.some(
      (path) => path === name || path.startsWith(`${name}.`),
    ),
  );
}

/**
 * Dot-paths of the fields that actually carry an error.
 *
 * react-hook-form nests errors to mirror the values, and an array's entries come
 * back as a sparse array, so the tree is walked rather than keyed directly. A
 * node holding a `message` is the error itself and is not descended into.
 */
function collectErrorPaths(
  node: unknown,
  prefix = "",
  out: string[] = [],
): string[] {
  if (!node || typeof node !== "object") return out;

  if ("message" in (node as Record<string, unknown>) && prefix) {
    out.push(prefix);
    return out;
  }

  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (value == null) continue;
    collectErrorPaths(value, prefix ? `${prefix}.${key}` : key, out);
  }

  return out;
}
